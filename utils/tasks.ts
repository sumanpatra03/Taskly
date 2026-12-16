import { DateUpdates } from '@/hooks/useTaskQueries';
import { createClient } from './supabase/client';

const supabase = createClient();

export const tasks = {
  // Board-related operations
  board: {
    getProjectTasks: async (projectId: string) => {
      const { data, error } = await supabase
        .from('tasks')
        .select(
          `
          id,
          title,
          status_id,
          sprint_id,
          issue_number,
          issue_key,
          issue_type,
          parent_task_id,
          statusPosition,
          story_points,
          startDate,
          endDate,
          creator:created_by ( id, name, avatar ),
          size ( id, label, color ),
          priority ( id, label, color, order ),
          task_labels (
            labels ( id, label, color )
          ),
          task_assignees (
            users ( id, name, avatar, description, links )
          )
        `
        )
        .eq('project_id', projectId);

      if (error) throw error;

      return data.map((task) => ({
        ...task,
        labels: task.task_labels?.map((tl) => tl.labels) || [],
        assignees: task.task_assignees?.map((a) => a.users) || [],
        task_labels: null,
        task_assignees: null,
      })) as any[];
    },

    updatePosition: async (taskId: string, statusPosition: number) => {
      const { data, error } = await supabase
        .from('tasks')
        .update({
          statusPosition,
          updated_at: new Date(),
        })
        .eq('id', taskId)
        .select('*')
        .single();

      if (error) throw error;
      return data as ITask;
    },

    moveTask: async (
      taskId: string,
      statusId: string,
      statusPosition: number
    ) => {
      const { data, error } = await supabase
        .from('tasks')
        .update({
          status_id: statusId,
          statusPosition,
          updated_at: new Date(),
        })
        .eq('id', taskId)
        .select('*')
        .single();

      if (error) throw error;
      return data as ITask;
    },

    bulkUpdate: async (
      taskIds: string[],
      updates: { status_id?: string; priority?: string | null; sprint_id?: string | null }
    ) => {
      if (taskIds.length === 0) return;
      const { error } = await supabase
        .from('tasks')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .in('id', taskIds);
      if (error) throw error;
    },

    bulkDelete: async (taskIds: string[]) => {
      if (taskIds.length === 0) return;
      const { error } = await supabase
        .from('tasks')
        .delete()
        .in('id', taskIds);
      if (error) throw error;
    },
  },

  // Task details operations
  details: {
    get: async (taskId: string) => {
      const { data, error } = await supabase
        .from('tasks')
        .select(
          `
          *,
          creator:created_by ( id, name, avatar, description, links ),
          size ( id, label, color ),
          priority ( id, label, color, order ),
          task_labels (
            labels ( id, label, color )
          ),
          task_assignees (
            users ( id, name, description, avatar, links )
          )
        `
        )
        .eq('id', taskId)
        .single();

      if (error) throw error;

      return {
        ...data,
        labels: data.task_labels?.map((tl: any) => tl.labels) || [],
        assignees: data.task_assignees?.map((a: any) => a.users) || [],
        task_labels: null,
        task_assignees: null,
      } as ITaskWithOptions;
    },

    update: async (taskId: string, updates: Partial<ITask>) => {
      const payload = { ...updates };

      // Handle task_labels junction table
      if ('labels' in payload) {
        const labelIds = payload.labels || [];
        delete payload.labels; // Remove from main task update

        // First delete existing task-label relationships
        const { error: deleteLabelsError } = await supabase
          .from('task_labels')
          .delete()
          .eq('task_id', taskId);
        if (deleteLabelsError) throw deleteLabelsError;

        // Then insert new ones if any
        if (labelIds.length > 0) {
          const { error: insertLabelsError } = await supabase
            .from('task_labels')
            .insert(
              labelIds.map((labelId) => ({
                task_id: taskId,
                label_id: labelId,
                created_at: new Date(),
                updated_at: new Date(),
              }))
            );
          if (insertLabelsError) throw insertLabelsError;
        }
      }

      // Handle task_assignees junction table
      if ('assignees' in payload) {
        const assigneeIds = payload.assignees || [];
        delete payload.assignees;

        const { error: deleteAssigneesError } = await supabase
          .from('task_assignees')
          .delete()
          .eq('task_id', taskId);
        if (deleteAssigneesError) throw deleteAssigneesError;

        if (assigneeIds.length > 0) {
          const { error: insertAssigneesError } = await supabase
            .from('task_assignees')
            .insert(
              assigneeIds.map((userId) => ({
                task_id: taskId,
                user_id: userId,
                created_at: new Date(),
                updated_at: new Date(),
              }))
            );
          if (insertAssigneesError) throw insertAssigneesError;
        }
      }

      // Update main task if there are any direct table updates
      if (Object.keys(payload).length > 0) {
        const { data, error } = await supabase
          .from('tasks')
          .update({ ...payload, updated_at: new Date() })
          .eq('id', taskId)
          .select('*')
          .single();

        if (error) throw error;
        return data as ITask;
      }

      return null;
    },

    delete: async (taskId: string) => {
      const { error } = await supabase.from('tasks').delete().eq('id', taskId);
      if (error) throw error;
    },

    updateDates: async (taskId: string, dates: DateUpdates) => {
      const { data, error } = await supabase
        .from('tasks')
        .update({
          startDate: dates.startDate,
          endDate: dates.endDate,
          updated_at: new Date().toISOString(),
        })
        .eq('id', taskId)
        .select('*')
        .single();

      if (error) throw error;
      return data as ITask;
    },

    bulkUpdate: async (
      taskIds: string[],
      updates: { status_id?: string; priority?: string | null; sprint_id?: string | null }
    ) => {
      if (taskIds.length === 0) return;
      const { error } = await supabase
        .from('tasks')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .in('id', taskIds);
      if (error) throw error;
    },

    bulkDelete: async (taskIds: string[]) => {
      if (taskIds.length === 0) return;
      const { error } = await supabase
        .from('tasks')
        .delete()
        .in('id', taskIds);
      if (error) throw error;
    },
  },

  // Task creation
  create: async (task: Partial<ITask>) => {
    const { data: createdTask, error } = await supabase
      .from('tasks')
      .insert(task)
      .select(
        `
        *,
        creator:created_by (
          id,
          name,
          avatar
        )
      `
      )
      .single();

    if (error) throw error;
    return createdTask as ITaskWithOptions;
  },
};
