-- ==========================================
-- Taskly Database Schema Backup
-- Target Platform: PostgreSQL (Supabase)
-- ==========================================

-- ------------------------------------------
-- 1. Table: public.users
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    avatar TEXT,
    description TEXT,
    links JSONB DEFAULT '[]'::jsonb,
    provider TEXT NOT NULL CHECK (provider IN ('google', 'github', 'email')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 2. Table: public.projects
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    readme TEXT,
    project_key TEXT,
    issue_counter INTEGER NOT NULL DEFAULT 0,
    start_date DATE,
    end_date DATE,
    environment TEXT,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    closed BOOLEAN DEFAULT false NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 3. Table: public.project_members
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'write', 'read')),
    "invitationStatus" TEXT NOT NULL CHECK ("invitationStatus" IN ('invited', 'accepted', 'declined', 'expired')),
    invited_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    joined_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT unique_project_member UNIQUE (project_id, user_id)
);

-- ------------------------------------------
-- 4. Table: public.statuses
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.statuses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    label TEXT NOT NULL,
    description TEXT,
    color TEXT,
    "order" INTEGER NOT NULL,
    "limit" INTEGER DEFAULT 5 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 5. Table: public.priorities
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.priorities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    label TEXT NOT NULL,
    description TEXT,
    color TEXT,
    "order" INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 6. Table: public.sizes
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.sizes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    label TEXT NOT NULL,
    description TEXT,
    color TEXT,
    "order" INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 7. Table: public.labels
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.labels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    label TEXT NOT NULL,
    description TEXT,
    color TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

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

-- ------------------------------------------
-- 8. Table: public.tasks
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    status_id UUID REFERENCES public.statuses(id) ON DELETE SET NULL,
    sprint_id UUID REFERENCES public.sprints(id) ON DELETE SET NULL,
    module_id UUID,
    feature_id UUID,
    issue_number INTEGER,
    issue_key TEXT,
    issue_type TEXT NOT NULL DEFAULT 'task' CHECK (issue_type IN ('epic', 'story', 'task', 'bug')),
    parent_task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL,
    size UUID REFERENCES public.sizes(id) ON DELETE SET NULL,
    priority UUID REFERENCES public.priorities(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT,
    api_or_db TEXT,
    story_points INTEGER DEFAULT NULL,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    "startDate" TIMESTAMP WITH TIME ZONE,
    "endDate" TIMESTAMP WITH TIME ZONE,
    actual_start_date TIMESTAMP WITH TIME ZONE,
    actual_end_date TIMESTAMP WITH TIME ZONE,
    "statusPosition" DOUBLE PRECISION DEFAULT 0.0 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 9. Table: public.subtasks
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.subtasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE NOT NULL,
    title TEXT NOT NULL,
    completed BOOLEAN DEFAULT false NOT NULL,
    position INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 10. Table: public.task_assignees (Junction Table)
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.task_assignees (
    task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    assignment_role TEXT NOT NULL DEFAULT 'developer' CHECK (assignment_role IN ('developer', 'tester')),
    assigned_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (task_id, user_id)
);

-- ------------------------------------------
-- 11. Table: public.task_labels (Junction Table)
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.task_labels (
    task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE NOT NULL,
    label_id UUID REFERENCES public.labels(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (task_id, label_id)
);

-- ------------------------------------------
-- 12. Table: public.comments
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 13. Table: public.activities
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    content JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 14. Table: public.task_custom_fields
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.task_custom_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('text', 'number', 'select', 'date')),
    options TEXT[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ------------------------------------------
-- 15. Table: public.task_custom_field_values
-- ------------------------------------------
CREATE TABLE IF NOT EXISTS public.task_custom_field_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE NOT NULL,
    field_id UUID REFERENCES public.task_custom_fields(id) ON DELETE CASCADE NOT NULL,
    value TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT unique_task_field UNIQUE (task_id, field_id)
);

-- ------------------------------------------
-- 16. Table: public.task_links
-- ------------------------------------------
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

-- ------------------------------------------
-- 17. Table: public.modules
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
-- 18. Table: public.features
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

-- Foreign keys for tasks.module_id and tasks.feature_id
ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS tasks_module_id_fkey;
ALTER TABLE public.tasks
ADD CONSTRAINT tasks_module_id_fkey FOREIGN KEY (module_id) REFERENCES public.modules(id) ON DELETE SET NULL;

ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS tasks_feature_id_fkey;
ALTER TABLE public.tasks
ADD CONSTRAINT tasks_feature_id_fkey FOREIGN KEY (feature_id) REFERENCES public.features(id) ON DELETE SET NULL;

-- ------------------------------------------
-- 19. Table: public.api_docs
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
-- 20. Table: public.test_cases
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
-- 21. Table: public.task_reviews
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
-- 22. Table: public.time_sheets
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
-- 23. Table: public.knowledge_base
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
-- PERFORMANCE INDEXES
-- ==========================================
CREATE INDEX IF NOT EXISTS idx_projects_created_by ON public.projects(created_by);
CREATE INDEX IF NOT EXISTS idx_project_members_project_id ON public.project_members(project_id);
CREATE INDEX IF NOT EXISTS idx_project_members_user_id ON public.project_members(user_id);
CREATE INDEX IF NOT EXISTS idx_statuses_project_id ON public.statuses(project_id);
CREATE INDEX IF NOT EXISTS idx_priorities_project_id ON public.priorities(project_id);
CREATE INDEX IF NOT EXISTS idx_sizes_project_id ON public.sizes(project_id);
CREATE INDEX IF NOT EXISTS idx_labels_project_id ON public.labels(project_id);
CREATE INDEX IF NOT EXISTS idx_sprints_project_id ON public.sprints(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_project_id ON public.tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status_id ON public.tasks(status_id);
CREATE INDEX IF NOT EXISTS idx_tasks_sprint_id ON public.tasks(sprint_id);
CREATE INDEX IF NOT EXISTS idx_tasks_issue_key ON public.tasks(issue_key);
CREATE INDEX IF NOT EXISTS idx_tasks_issue_type ON public.tasks(issue_type);
CREATE INDEX IF NOT EXISTS idx_tasks_parent_task_id ON public.tasks(parent_task_id);
CREATE INDEX IF NOT EXISTS idx_task_links_source ON public.task_links(source_task_id);
CREATE INDEX IF NOT EXISTS idx_task_links_target ON public.task_links(target_task_id);
CREATE INDEX IF NOT EXISTS idx_subtasks_task_id ON public.subtasks(task_id);
CREATE INDEX IF NOT EXISTS idx_comments_task_id ON public.comments(task_id);
CREATE INDEX IF NOT EXISTS idx_activities_task_id ON public.activities(task_id);
CREATE INDEX IF NOT EXISTS idx_task_custom_fields_project_id ON public.task_custom_fields(project_id);
CREATE INDEX IF NOT EXISTS idx_task_custom_field_values_task_id ON public.task_custom_field_values(task_id);
CREATE INDEX IF NOT EXISTS idx_task_custom_field_values_field_id ON public.task_custom_field_values(field_id);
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
