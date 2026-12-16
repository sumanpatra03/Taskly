-- ==========================================
-- Sprints & Backlog Migration
-- ==========================================

-- 1. Create sprints table
CREATE TABLE IF NOT EXISTS public.sprints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    goal TEXT,
    status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'completed')),
    start_date TIMESTAMP WITH TIME ZONE,
    end_date TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Add sprint_id column to tasks
ALTER TABLE public.tasks
ADD COLUMN IF NOT EXISTS sprint_id UUID REFERENCES public.sprints(id) ON DELETE SET NULL;

-- 3. Enable RLS on sprints
ALTER TABLE public.sprints ENABLE ROW LEVEL SECURITY;

-- 4. RLS policies for sprints (idempotent)
DROP POLICY IF EXISTS "Allow all members to read sprints" ON public.sprints;
CREATE POLICY "Allow all members to read sprints"
ON public.sprints FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.project_members
        WHERE project_members.project_id = sprints.project_id
          AND project_members.user_id = auth.uid()
          AND project_members."invitationStatus" = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.projects
        WHERE projects.id = sprints.project_id
          AND projects.created_by = auth.uid()
    )
);

DROP POLICY IF EXISTS "Allow write members to manage sprints" ON public.sprints;
CREATE POLICY "Allow write members to manage sprints"
ON public.sprints FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM public.project_members
        WHERE project_members.project_id = sprints.project_id
          AND project_members.user_id = auth.uid()
          AND project_members.role IN ('owner', 'admin', 'write')
          AND project_members."invitationStatus" = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.projects
        WHERE projects.id = sprints.project_id
          AND projects.created_by = auth.uid()
    )
);

-- 5. Indexes for performance
CREATE INDEX IF NOT EXISTS idx_sprints_project_id ON public.sprints(project_id);
CREATE INDEX IF NOT EXISTS idx_sprints_status ON public.sprints(status);
CREATE INDEX IF NOT EXISTS idx_tasks_sprint_id ON public.tasks(sprint_id);
