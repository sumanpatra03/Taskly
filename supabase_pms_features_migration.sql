-- ==========================================
-- PMS Features Migration (Modules, Features, API Docs,
-- Test Cases, Code Reviews, Time Sheets, Knowledge Base,
-- Actual Dates, Assignment Roles, Project Environment)
-- ==========================================

-- ------------------------------------------
-- 1. Extend public.projects
-- ------------------------------------------
ALTER TABLE public.projects
ADD COLUMN IF NOT EXISTS start_date DATE,
ADD COLUMN IF NOT EXISTS end_date DATE,
ADD COLUMN IF NOT EXISTS environment TEXT;

-- ------------------------------------------
-- 2. Table: public.modules
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '' NOT NULL,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 3. Table: public.features (Epics / Functional Features)
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    module_id UUID REFERENCES public.modules(id) ON DELETE CASCADE NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '' NOT NULL,
    planned BOOLEAN DEFAULT false NOT NULL,
    frontend_doc TEXT DEFAULT '' NOT NULL,
    backend_doc TEXT DEFAULT '' NOT NULL,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 4. Table: public.api_docs
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.api_docs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    feature_id UUID REFERENCES public.features(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    endpoint TEXT DEFAULT '' NOT NULL,
    method TEXT NOT NULL DEFAULT 'GET' CHECK (method IN ('GET', 'POST', 'PUT', 'PATCH', 'DELETE')),
    auth_required BOOLEAN DEFAULT true NOT NULL,
    description TEXT DEFAULT '' NOT NULL,
    parameters TEXT DEFAULT '' NOT NULL,
    response TEXT DEFAULT '' NOT NULL,
    notes TEXT DEFAULT '' NOT NULL,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 5. Extend public.tasks & public.task_assignees
-- ------------------------------------------
ALTER TABLE public.tasks
ADD COLUMN IF NOT EXISTS actual_start_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS actual_end_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS api_or_db TEXT,
ADD COLUMN IF NOT EXISTS module_id UUID REFERENCES public.modules(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS feature_id UUID REFERENCES public.features(id) ON DELETE SET NULL;

ALTER TABLE public.task_assignees
ADD COLUMN IF NOT EXISTS assignment_role TEXT NOT NULL DEFAULT 'developer',
ADD COLUMN IF NOT EXISTS assigned_by UUID REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE public.task_assignees DROP CONSTRAINT IF EXISTS task_assignees_role_check;
ALTER TABLE public.task_assignees
ADD CONSTRAINT task_assignees_role_check CHECK (assignment_role IN ('developer', 'tester'));

-- ------------------------------------------
-- 6. Table: public.test_cases
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.test_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE NOT NULL,
    written_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    test_steps TEXT DEFAULT '' NOT NULL,
    expected_result TEXT DEFAULT '' NOT NULL,
    actual_result TEXT DEFAULT '' NOT NULL,
    start_date DATE,
    end_date DATE,
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
    status TEXT NOT NULL DEFAULT 'not_tested' CHECK (status IN ('not_tested', 'passed', 'failed', 'blocked')),
    comments TEXT DEFAULT '' NOT NULL,
    attachments JSONB DEFAULT '[]'::jsonb NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 7. Table: public.task_reviews (Code Reviews)
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.task_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE NOT NULL,
    reviewer_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    comments TEXT DEFAULT '' NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'changes_requested', 'rejected')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 8. Table: public.time_sheets
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.time_sheets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    is_holiday BOOLEAN DEFAULT false NOT NULL,
    from_time TEXT,
    to_time TEXT,
    duration_minutes INTEGER DEFAULT 0 NOT NULL,
    note TEXT DEFAULT '' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 9. Table: public.knowledge_base
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.knowledge_base (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kb_number SERIAL NOT NULL,
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT DEFAULT '' NOT NULL,
    tags TEXT[] DEFAULT '{}' NOT NULL,
    attachments JSONB DEFAULT '[]'::jsonb NOT NULL,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_docs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_sheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_base ENABLE ROW LEVEL SECURITY;

-- Helper RLS expressions reused per project-scoped table
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['modules', 'features', 'api_docs', 'test_cases', 'task_reviews']
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Members can read %I" ON public.%I', tbl, tbl);
        EXECUTE format($p$
            CREATE POLICY "Members can read %I" ON public.%I FOR SELECT
            USING (
                EXISTS (
                    SELECT 1 FROM public.project_members pm
                    WHERE pm.project_id = %I.project_id
                      AND pm.user_id = auth.uid()
                      AND pm."invitationStatus" = 'accepted'
                ) OR EXISTS (
                    SELECT 1 FROM public.projects p
                    WHERE p.id = %I.project_id
                      AND p.created_by = auth.uid()
                )
            )
        $p$, tbl, tbl, tbl, tbl);

        EXECUTE format('DROP POLICY IF EXISTS "Write members can manage %I" ON public.%I', tbl, tbl);
        EXECUTE format($p$
            CREATE POLICY "Write members can manage %I" ON public.%I FOR ALL
            USING (
                EXISTS (
                    SELECT 1 FROM public.project_members pm
                    WHERE pm.project_id = %I.project_id
                      AND pm.user_id = auth.uid()
                      AND pm.role IN ('owner', 'admin', 'write')
                      AND pm."invitationStatus" = 'accepted'
                ) OR EXISTS (
                    SELECT 1 FROM public.projects p
                    WHERE p.id = %I.project_id
                      AND p.created_by = auth.uid()
                )
            )
        $p$, tbl, tbl, tbl, tbl);
    END LOOP;
END $$;

-- Time sheets RLS: users can read their own + team entries for projects they belong to; manage own (or admin/owner)
DROP POLICY IF EXISTS "Read time sheets" ON public.time_sheets;
CREATE POLICY "Read time sheets" ON public.time_sheets FOR SELECT
USING (
    user_id = auth.uid()
    OR (
        project_id IS NOT NULL AND (
            EXISTS (
                SELECT 1 FROM public.project_members pm
                WHERE pm.project_id = time_sheets.project_id
                  AND pm.user_id = auth.uid()
                  AND pm."invitationStatus" = 'accepted'
            ) OR EXISTS (
                SELECT 1 FROM public.projects p
                WHERE p.id = time_sheets.project_id
                  AND p.created_by = auth.uid()
            )
        )
    )
);

DROP POLICY IF EXISTS "Manage own time sheets" ON public.time_sheets;
CREATE POLICY "Manage own time sheets" ON public.time_sheets FOR ALL
USING (
    user_id = auth.uid()
    OR (
        project_id IS NOT NULL AND (
            EXISTS (
                SELECT 1 FROM public.project_members pm
                WHERE pm.project_id = time_sheets.project_id
                  AND pm.user_id = auth.uid()
                  AND pm.role IN ('owner', 'admin')
                  AND pm."invitationStatus" = 'accepted'
            ) OR EXISTS (
                SELECT 1 FROM public.projects p
                WHERE p.id = time_sheets.project_id
                  AND p.created_by = auth.uid()
            )
        )
    )
);

-- Knowledge Base RLS: global (project_id IS NULL) visible to all authenticated; project docs scoped to members
DROP POLICY IF EXISTS "Read knowledge base" ON public.knowledge_base;
CREATE POLICY "Read knowledge base" ON public.knowledge_base FOR SELECT
USING (
    (project_id IS NULL AND auth.uid() IS NOT NULL)
    OR EXISTS (
        SELECT 1 FROM public.project_members pm
        WHERE pm.project_id = knowledge_base.project_id
          AND pm.user_id = auth.uid()
          AND pm."invitationStatus" = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = knowledge_base.project_id
          AND p.created_by = auth.uid()
    )
);

DROP POLICY IF EXISTS "Manage knowledge base" ON public.knowledge_base;
CREATE POLICY "Manage knowledge base" ON public.knowledge_base FOR ALL
USING (
    (project_id IS NULL AND (created_by = auth.uid() OR auth.uid() IS NOT NULL))
    OR EXISTS (
        SELECT 1 FROM public.project_members pm
        WHERE pm.project_id = knowledge_base.project_id
          AND pm.user_id = auth.uid()
          AND pm.role IN ('owner', 'admin', 'write')
          AND pm."invitationStatus" = 'accepted'
    ) OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = knowledge_base.project_id
          AND p.created_by = auth.uid()
    )
);

-- ==========================================
-- PERFORMANCE INDEXES
-- ==========================================
CREATE INDEX IF NOT EXISTS idx_modules_project_id ON public.modules(project_id);
CREATE INDEX IF NOT EXISTS idx_features_project_id ON public.features(project_id);
CREATE INDEX IF NOT EXISTS idx_features_module_id ON public.features(module_id);
CREATE INDEX IF NOT EXISTS idx_api_docs_project_id ON public.api_docs(project_id);
CREATE INDEX IF NOT EXISTS idx_api_docs_feature_id ON public.api_docs(feature_id);
CREATE INDEX IF NOT EXISTS idx_tasks_module_id ON public.tasks(module_id);
CREATE INDEX IF NOT EXISTS idx_tasks_feature_id ON public.tasks(feature_id);
CREATE INDEX IF NOT EXISTS idx_test_cases_project_id ON public.test_cases(project_id);
CREATE INDEX IF NOT EXISTS idx_test_cases_task_id ON public.test_cases(task_id);
CREATE INDEX IF NOT EXISTS idx_task_reviews_project_id ON public.task_reviews(project_id);
CREATE INDEX IF NOT EXISTS idx_task_reviews_task_id ON public.task_reviews(task_id);
CREATE INDEX IF NOT EXISTS idx_time_sheets_user_id ON public.time_sheets(user_id);
CREATE INDEX IF NOT EXISTS idx_time_sheets_project_id ON public.time_sheets(project_id);
CREATE INDEX IF NOT EXISTS idx_time_sheets_task_id ON public.time_sheets(task_id);
CREATE INDEX IF NOT EXISTS idx_time_sheets_date ON public.time_sheets(date);
CREATE INDEX IF NOT EXISTS idx_knowledge_base_project_id ON public.knowledge_base(project_id);
