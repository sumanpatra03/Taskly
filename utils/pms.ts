import { createClient } from './supabase/client';
import { computeDurationMinutes, isMissingSchemaError } from '@/lib/pms-helpers';

const supabase = createClient();

export const pms = {
  // ------------------------------------------
  // Modules
  // ------------------------------------------
  modules: {
    getAll: async (projectId: string): Promise<IModule[]> => {
      const { data, error } = await supabase
        .from('modules')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as IModule[];
    },
    create: async (payload: {
      project_id: string;
      name: string;
      description?: string;
      created_by?: string | null;
    }): Promise<IModule> => {
      const { data, error } = await supabase
        .from('modules')
        .insert({
          ...payload,
          description: payload.description || '',
        })
        .select()
        .single();
      if (error) throw error;
      return data as IModule;
    },
    update: async (
      id: string,
      updates: Partial<Pick<IModule, 'name' | 'description'>>
    ): Promise<IModule> => {
      const { data, error } = await supabase
        .from('modules')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as IModule;
    },
    delete: async (id: string) => {
      const { error } = await supabase.from('modules').delete().eq('id', id);
      if (error) throw error;
    },
  },

  // ------------------------------------------
  // Features (under Modules)
  // ------------------------------------------
  features: {
    getAll: async (projectId: string): Promise<IFeature[]> => {
      const { data, error } = await supabase
        .from('features')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as IFeature[];
    },
    create: async (payload: {
      project_id: string;
      module_id: string;
      title: string;
      description?: string;
      planned?: boolean;
      frontend_doc?: string;
      backend_doc?: string;
      created_by?: string | null;
    }): Promise<IFeature> => {
      const { data, error } = await supabase
        .from('features')
        .insert({
          ...payload,
          description: payload.description || '',
          planned: !!payload.planned,
          frontend_doc: payload.frontend_doc || '',
          backend_doc: payload.backend_doc || '',
        })
        .select()
        .single();
      if (error) throw error;
      return data as IFeature;
    },
    update: async (
      id: string,
      updates: Partial<
        Pick<
          IFeature,
          'module_id' | 'title' | 'description' | 'planned' | 'frontend_doc' | 'backend_doc'
        >
      >
    ): Promise<IFeature> => {
      const { data, error } = await supabase
        .from('features')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as IFeature;
    },
    delete: async (id: string) => {
      const { error } = await supabase.from('features').delete().eq('id', id);
      if (error) throw error;
    },
  },

  // ------------------------------------------
  // API Documentation (under Features)
  // ------------------------------------------
  apiDocs: {
    getAll: async (projectId: string): Promise<IApiDoc[]> => {
      const { data, error } = await supabase
        .from('api_docs')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as IApiDoc[];
    },
    create: async (payload: {
      project_id: string;
      feature_id: string;
      name: string;
      endpoint?: string;
      method: ApiMethod;
      auth_required: boolean;
      description?: string;
      parameters?: string;
      response?: string;
      notes?: string;
      created_by?: string | null;
    }): Promise<IApiDoc> => {
      const { data, error } = await supabase
        .from('api_docs')
        .insert({
          ...payload,
          endpoint: payload.endpoint || '',
          description: payload.description || '',
          parameters: payload.parameters || '',
          response: payload.response || '',
          notes: payload.notes || '',
        })
        .select()
        .single();
      if (error) throw error;
      return data as IApiDoc;
    },
    update: async (
      id: string,
      updates: Partial<
        Pick<
          IApiDoc,
          'name' | 'endpoint' | 'method' | 'auth_required' | 'description' | 'parameters' | 'response' | 'notes'
        >
      >
    ): Promise<IApiDoc> => {
      const { data, error } = await supabase
        .from('api_docs')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as IApiDoc;
    },
    delete: async (id: string) => {
      const { error } = await supabase.from('api_docs').delete().eq('id', id);
      if (error) throw error;
    },
  },

  // ------------------------------------------
  // Task Assignee Roles (Developer / Tester)
  // ------------------------------------------
  assigneeRoles: {
    getByTask: async (taskId: string): Promise<ITaskAssigneeWithRole[]> => {
      const { data, error } = await supabase
        .from('task_assignees')
        .select('user_id, assignment_role, assigned_by')
        .eq('task_id', taskId);
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as ITaskAssigneeWithRole[];
    },
    updateRole: async (
      taskId: string,
      userId: string,
      role: AssignmentRole
    ) => {
      const { error } = await supabase
        .from('task_assignees')
        .update({ assignment_role: role, updated_at: new Date().toISOString() })
        .eq('task_id', taskId)
        .eq('user_id', userId);
      if (error) throw error;
    },
  },

  // ------------------------------------------
  // Test Cases (QA)
  // ------------------------------------------
  testCases: {
    getByTask: async (taskId: string): Promise<ITestCase[]> => {
      const { data, error } = await supabase
        .from('test_cases')
        .select('*, author:written_by ( id, name, avatar )')
        .eq('task_id', taskId)
        .order('created_at', { ascending: false });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as unknown as ITestCase[];
    },
    getByProject: async (projectId: string): Promise<ITestCase[]> => {
      const { data, error } = await supabase
        .from('test_cases')
        .select(
          '*, author:written_by ( id, name, avatar ), task:task_id ( id, title, issue_key )'
        )
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as unknown as ITestCase[];
    },
    create: async (payload: {
      project_id: string;
      task_id: string;
      written_by?: string | null;
      title: string;
      test_steps?: string;
      expected_result?: string;
      actual_result?: string;
      start_date?: string | null;
      end_date?: string | null;
      priority: TestCasePriority;
      status: TestCaseStatus;
      comments?: string;
      attachments?: IAttachmentItem[];
    }): Promise<ITestCase> => {
      const { data, error } = await supabase
        .from('test_cases')
        .insert({
          ...payload,
          test_steps: payload.test_steps || '',
          expected_result: payload.expected_result || '',
          actual_result: payload.actual_result || '',
          comments: payload.comments || '',
          attachments: payload.attachments || [],
        })
        .select('*, author:written_by ( id, name, avatar )')
        .single();
      if (error) throw error;
      return data as unknown as ITestCase;
    },
    update: async (
      id: string,
      updates: Partial<
        Pick<
          ITestCase,
          | 'title'
          | 'test_steps'
          | 'expected_result'
          | 'actual_result'
          | 'start_date'
          | 'end_date'
          | 'priority'
          | 'status'
          | 'comments'
          | 'attachments'
        >
      >
    ): Promise<ITestCase> => {
      const { data, error } = await supabase
        .from('test_cases')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*, author:written_by ( id, name, avatar )')
        .single();
      if (error) throw error;
      return data as unknown as ITestCase;
    },
    delete: async (id: string) => {
      const { error } = await supabase.from('test_cases').delete().eq('id', id);
      if (error) throw error;
    },
  },

  // ------------------------------------------
  // Code Reviews
  // ------------------------------------------
  reviews: {
    getByTask: async (taskId: string): Promise<ITaskReview[]> => {
      const { data, error } = await supabase
        .from('task_reviews')
        .select('*, reviewer:reviewer_id ( id, name, avatar )')
        .eq('task_id', taskId)
        .order('created_at', { ascending: false });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as unknown as ITaskReview[];
    },
    getByProject: async (projectId: string): Promise<ITaskReview[]> => {
      const { data, error } = await supabase
        .from('task_reviews')
        .select(
          '*, reviewer:reviewer_id ( id, name, avatar ), task:task_id ( id, title, issue_key )'
        )
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as unknown as ITaskReview[];
    },
    create: async (payload: {
      project_id: string;
      task_id: string;
      reviewer_id?: string | null;
      comments?: string;
      status: ReviewStatus;
    }): Promise<ITaskReview> => {
      const { data, error } = await supabase
        .from('task_reviews')
        .insert({
          ...payload,
          comments: payload.comments || '',
        })
        .select('*, reviewer:reviewer_id ( id, name, avatar )')
        .single();
      if (error) throw error;
      return data as unknown as ITaskReview;
    },
    update: async (
      id: string,
      updates: Partial<Pick<ITaskReview, 'status' | 'comments' | 'reviewer_id'>>
    ): Promise<ITaskReview> => {
      const { data, error } = await supabase
        .from('task_reviews')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*, reviewer:reviewer_id ( id, name, avatar )')
        .single();
      if (error) throw error;
      return data as unknown as ITaskReview;
    },
    delete: async (id: string) => {
      const { error } = await supabase.from('task_reviews').delete().eq('id', id);
      if (error) throw error;
    },
  },

  // ------------------------------------------
  // Time Sheets
  // ------------------------------------------
  timeSheets: {
    getByProject: async (projectId: string): Promise<ITimeSheet[]> => {
      const { data, error } = await supabase
        .from('time_sheets')
        .select(
          `
          *,
          user:user_id ( id, name, avatar, email ),
          project:project_id ( id, name, project_key ),
          task:task_id ( id, title, issue_key, issue_type )
        `
        )
        .eq('project_id', projectId)
        .order('date', { ascending: false })
        .order('from_time', { ascending: false });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as unknown as ITimeSheet[];
    },
    getByTask: async (taskId: string): Promise<ITimeSheet[]> => {
      const { data, error } = await supabase
        .from('time_sheets')
        .select(
          `
          *,
          user:user_id ( id, name, avatar, email )
        `
        )
        .eq('task_id', taskId)
        .order('date', { ascending: false });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as unknown as ITimeSheet[];
    },
    getMine: async (userId: string): Promise<ITimeSheet[]> => {
      const { data, error } = await supabase
        .from('time_sheets')
        .select(
          `
          *,
          user:user_id ( id, name, avatar, email ),
          project:project_id ( id, name, project_key ),
          task:task_id ( id, title, issue_key, issue_type )
        `
        )
        .eq('user_id', userId)
        .order('date', { ascending: false })
        .order('from_time', { ascending: false });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as unknown as ITimeSheet[];
    },
    create: async (payload: {
      user_id: string;
      project_id?: string | null;
      task_id?: string | null;
      date: string;
      is_holiday: boolean;
      from_time?: string | null;
      to_time?: string | null;
      note?: string;
    }): Promise<ITimeSheet> => {
      const duration_minutes = payload.is_holiday
        ? 0
        : computeDurationMinutes(payload.from_time, payload.to_time);
      const { data, error } = await supabase
        .from('time_sheets')
        .insert({
          user_id: payload.user_id,
          project_id: payload.is_holiday ? null : payload.project_id || null,
          task_id: payload.is_holiday ? null : payload.task_id || null,
          date: payload.date,
          is_holiday: payload.is_holiday,
          from_time: payload.is_holiday ? null : payload.from_time || null,
          to_time: payload.is_holiday ? null : payload.to_time || null,
          duration_minutes,
          note: payload.note || '',
        })
        .select(
          `
          *,
          user:user_id ( id, name, avatar, email ),
          project:project_id ( id, name, project_key ),
          task:task_id ( id, title, issue_key, issue_type )
        `
        )
        .single();
      if (error) throw error;
      return data as unknown as ITimeSheet;
    },
    delete: async (id: string) => {
      const { error } = await supabase.from('time_sheets').delete().eq('id', id);
      if (error) throw error;
    },
  },

  // ------------------------------------------
  // Knowledge Base (Project + Global)
  // ------------------------------------------
  knowledgeBase: {
    getForProject: async (projectId: string): Promise<IKnowledgeBaseDoc[]> => {
      const { data, error } = await supabase
        .from('knowledge_base')
        .select(
          `
          *,
          author:created_by ( id, name, avatar ),
          project:project_id ( id, name, project_key )
        `
        )
        .or(`project_id.eq.${projectId},project_id.is.null`)
        .order('created_at', { ascending: false });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as unknown as IKnowledgeBaseDoc[];
    },
    getAllAccessible: async (): Promise<IKnowledgeBaseDoc[]> => {
      const { data, error } = await supabase
        .from('knowledge_base')
        .select(
          `
          *,
          author:created_by ( id, name, avatar ),
          project:project_id ( id, name, project_key )
        `
        )
        .order('created_at', { ascending: false });
      if (error) {
        if (isMissingSchemaError(error)) return [];
        throw error;
      }
      return (data || []) as unknown as IKnowledgeBaseDoc[];
    },
    create: async (payload: {
      project_id?: string | null;
      title: string;
      description?: string;
      tags?: string[];
      attachments?: IAttachmentItem[];
      created_by?: string | null;
    }): Promise<IKnowledgeBaseDoc> => {
      const { data, error } = await supabase
        .from('knowledge_base')
        .insert({
          project_id: payload.project_id || null,
          title: payload.title,
          description: payload.description || '',
          tags: payload.tags || [],
          attachments: payload.attachments || [],
          created_by: payload.created_by || null,
        })
        .select(
          `
          *,
          author:created_by ( id, name, avatar ),
          project:project_id ( id, name, project_key )
        `
        )
        .single();
      if (error) throw error;
      return data as unknown as IKnowledgeBaseDoc;
    },
    update: async (
      id: string,
      updates: Partial<
        Pick<
          IKnowledgeBaseDoc,
          'project_id' | 'title' | 'description' | 'tags' | 'attachments'
        >
      >
    ): Promise<IKnowledgeBaseDoc> => {
      const { data, error } = await supabase
        .from('knowledge_base')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select(
          `
          *,
          author:created_by ( id, name, avatar ),
          project:project_id ( id, name, project_key )
        `
        )
        .single();
      if (error) throw error;
      return data as unknown as IKnowledgeBaseDoc;
    },
    delete: async (id: string) => {
      const { error } = await supabase
        .from('knowledge_base')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
  },

  // ------------------------------------------
  // Cross-project "My Assigned Tasks"
  // ------------------------------------------
  myTasks: {
    getAll: async (userId: string): Promise<IMyTaskItem[]> => {
      const { data, error } = await supabase
        .from('task_assignees')
        .select(
          `
          assignment_role,
          task:task_id (
            id,
            title,
            issue_key,
            issue_type,
            project_id,
            status_id,
            startDate,
            endDate,
            actual_start_date,
            actual_end_date,
            project:project_id ( id, name ),
            status:status_id ( id, label, color ),
            task_assignees (
              users ( id, name, avatar )
            )
          )
        `
        )
        .eq('user_id', userId);

      // Graceful fallback if new columns aren't migrated yet
      if (error && isMissingSchemaError(error)) {
        const fallback = await supabase
          .from('task_assignees')
          .select(
            `
            task:task_id (
              id,
              title,
              issue_key,
              issue_type,
              project_id,
              status_id,
              startDate,
              endDate,
              project:project_id ( id, name ),
              status:status_id ( id, label, color ),
              task_assignees (
                users ( id, name, avatar )
              )
            )
          `
          )
          .eq('user_id', userId);
        if (fallback.error) throw fallback.error;
        return ((fallback.data || []) as any[])
          .filter((row) => row.task?.id)
          .map((row) => ({
            id: row.task.id,
            title: row.task.title,
            issue_key: row.task.issue_key,
            issue_type: row.task.issue_type,
            project_id: row.task.project_id,
            project_name: row.task.project?.name || 'Project',
            status_id: row.task.status_id,
            status_label: row.task.status?.label,
            status_color: row.task.status?.color,
            startDate: row.task.startDate,
            endDate: row.task.endDate,
            roles: ['developer'] as AssignmentRole[],
            assignees: (row.task.task_assignees || [])
              .map((a: any) => a.users)
              .filter(Boolean),
          }));
      }

      if (error) throw error;

      const byId = new Map<string, IMyTaskItem>();
      for (const row of (data || []) as any[]) {
        const t = row.task;
        if (!t?.id) continue;
        const role: AssignmentRole =
          row.assignment_role === 'tester' ? 'tester' : 'developer';
        const existing = byId.get(t.id);
        if (existing) {
          if (!existing.roles.includes(role)) existing.roles.push(role);
        } else {
          byId.set(t.id, {
            id: t.id,
            title: t.title,
            issue_key: t.issue_key,
            issue_type: t.issue_type,
            project_id: t.project_id,
            project_name: t.project?.name || 'Project',
            status_id: t.status_id,
            status_label: t.status?.label,
            status_color: t.status?.color,
            startDate: t.startDate,
            endDate: t.endDate,
            actual_start_date: t.actual_start_date,
            actual_end_date: t.actual_end_date,
            roles: [role],
            assignees: (t.task_assignees || [])
              .map((a: any) => a.users)
              .filter(Boolean),
          });
        }
      }
      return Array.from(byId.values());
    },
  },
};
