-- ==========================================
-- Issue Keys, Issue Types & Task Dependencies Migration
-- ==========================================

-- 1. Add project_key and issue_counter to projects
ALTER TABLE public.projects
ADD COLUMN IF NOT EXISTS project_key TEXT,
ADD COLUMN IF NOT EXISTS issue_counter INTEGER NOT NULL DEFAULT 0;

-- 2. Add issue_number, issue_key, issue_type, and parent_task_id to tasks
ALTER TABLE public.tasks
ADD COLUMN IF NOT EXISTS issue_number INTEGER,
ADD COLUMN IF NOT EXISTS issue_key TEXT,
ADD COLUMN IF NOT EXISTS issue_type TEXT NOT NULL DEFAULT 'task',
ADD COLUMN IF NOT EXISTS parent_task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL;

-- Ensure issue_type check constraint exists cleanly
ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS tasks_issue_type_check;
ALTER TABLE public.tasks
ADD CONSTRAINT tasks_issue_type_check CHECK (issue_type IN ('epic', 'story', 'task', 'bug'));

-- 3. Helper function to derive a clean 2-5 letter project key from project name
CREATE OR REPLACE FUNCTION public.derive_project_key(project_name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    cleaned TEXT;
BEGIN
    cleaned := upper(regexp_replace(coalesce(project_name, ''), '[^A-Za-z0-9]', '', 'g'));
    IF length(cleaned) >= 3 THEN
        RETURN substring(cleaned FROM 1 FOR 3);
    ELSIF length(cleaned) > 0 THEN
        RETURN rpad(cleaned, 3, 'X');
    ELSE
        RETURN 'TSK';
    END IF;
END;
$$;

-- 4. Backfill project_key for existing projects
UPDATE public.projects
SET project_key = public.derive_project_key(name)
WHERE project_key IS NULL OR trim(project_key) = '';

-- 5. Backfill issue_number & issue_key for existing tasks without one
WITH numbered_tasks AS (
    SELECT
        t.id,
        t.project_id,
        p.project_key,
        row_number() OVER (PARTITION BY t.project_id ORDER BY t.created_at ASC, t.id ASC) + coalesce(p.issue_counter, 0) AS seq
    FROM public.tasks t
    JOIN public.projects p ON p.id = t.project_id
    WHERE t.issue_number IS NULL OR t.issue_key IS NULL
)
UPDATE public.tasks t
SET
    issue_number = nt.seq,
    issue_key = nt.project_key || '-' || nt.seq
FROM numbered_tasks nt
WHERE t.id = nt.id;

-- Sync project issue_counter with highest existing issue_number
UPDATE public.projects p
SET issue_counter = coalesce((
    SELECT max(t.issue_number)
    FROM public.tasks t
    WHERE t.project_id = p.id
), 0);

-- 6. Trigger to auto-assign project_key on project insert
CREATE OR REPLACE FUNCTION public.set_default_project_key()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.project_key IS NULL OR trim(NEW.project_key) = '' THEN
        NEW.project_key := public.derive_project_key(NEW.name);
    ELSE
        NEW.project_key := upper(regexp_replace(NEW.project_key, '[^A-Za-z0-9]', '', 'g'));
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_projects_default_key ON public.projects;
CREATE TRIGGER trg_projects_default_key
BEFORE INSERT OR UPDATE OF project_key ON public.projects
FOR EACH ROW
EXECUTE FUNCTION public.set_default_project_key();

-- 7. Trigger to atomically increment issue_counter and set issue_number + issue_key on task insert
CREATE OR REPLACE FUNCTION public.assign_task_issue_key()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_key TEXT;
    v_num INTEGER;
BEGIN
    UPDATE public.projects
    SET
        project_key = coalesce(nullif(trim(project_key), ''), public.derive_project_key(name)),
        issue_counter = coalesce(issue_counter, 0) + 1
    WHERE id = NEW.project_id
    RETURNING project_key, issue_counter INTO v_key, v_num;

    NEW.issue_number := v_num;
    NEW.issue_key := v_key || '-' || v_num;
    IF NEW.issue_type IS NULL THEN
        NEW.issue_type := 'task';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tasks_assign_issue_key ON public.tasks;
CREATE TRIGGER trg_tasks_assign_issue_key
BEFORE INSERT ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.assign_task_issue_key();

-- 8. Create task_links table for dependencies (blocks / relates_to / duplicates)
CREATE TABLE IF NOT EXISTS public.task_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE NOT NULL,
    target_task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE NOT NULL,
    link_type TEXT NOT NULL CHECK (link_type IN ('blocks', 'relates_to', 'duplicates')),
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT no_self_link CHECK (source_task_id <> target_task_id),
    CONSTRAINT unique_task_link UNIQUE (source_task_id, target_task_id, link_type)
);

-- 9. Enable RLS on task_links
ALTER TABLE public.task_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all members to read task links" ON public.task_links;
CREATE POLICY "Allow all members to read task links"
ON public.task_links FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.tasks
        JOIN public.project_members ON project_members.project_id = tasks.project_id
        WHERE tasks.id = task_links.source_task_id
          AND project_members.user_id = auth.uid()
          AND project_members."invitationStatus" = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.tasks
        JOIN public.projects ON projects.id = tasks.project_id
        WHERE tasks.id = task_links.source_task_id
          AND projects.created_by = auth.uid()
    )
);

DROP POLICY IF EXISTS "Allow write members to manage task links" ON public.task_links;
CREATE POLICY "Allow write members to manage task links"
ON public.task_links FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM public.tasks
        JOIN public.project_members ON project_members.project_id = tasks.project_id
        WHERE tasks.id = task_links.source_task_id
          AND project_members.user_id = auth.uid()
          AND project_members.role IN ('owner', 'admin', 'write')
          AND project_members."invitationStatus" = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.tasks
        JOIN public.projects ON projects.id = tasks.project_id
        WHERE tasks.id = task_links.source_task_id
          AND projects.created_by = auth.uid()
    )
);

-- 10. Performance indexes
CREATE INDEX IF NOT EXISTS idx_tasks_issue_key ON public.tasks(issue_key);
CREATE INDEX IF NOT EXISTS idx_tasks_issue_type ON public.tasks(issue_type);
CREATE INDEX IF NOT EXISTS idx_tasks_parent_task_id ON public.tasks(parent_task_id);
CREATE INDEX IF NOT EXISTS idx_task_links_source ON public.task_links(source_task_id);
CREATE INDEX IF NOT EXISTS idx_task_links_target ON public.task_links(target_task_id);
