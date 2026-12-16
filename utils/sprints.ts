import { createClient } from './supabase/client';

const supabase = createClient();

export const sprints = {
  getProjectSprints: async (projectId: string): Promise<ISprint[]> => {
    const { data, error } = await supabase
      .from('sprints')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return (data || []) as ISprint[];
  },

  create: async (
    projectId: string,
    payload: {
      name: string;
      goal?: string | null;
      start_date?: string | null;
      end_date?: string | null;
    }
  ): Promise<ISprint> => {
    const { data, error } = await supabase
      .from('sprints')
      .insert({
        project_id: projectId,
        name: payload.name,
        goal: payload.goal ?? null,
        start_date: payload.start_date ?? null,
        end_date: payload.end_date ?? null,
        status: 'planned',
      })
      .select('*')
      .single();

    if (error) throw error;
    return data as ISprint;
  },

  update: async (
    sprintId: string,
    updates: Partial<
      Pick<ISprint, 'name' | 'goal' | 'status' | 'start_date' | 'end_date' | 'completed_at'>
    >
  ): Promise<ISprint> => {
    const { data, error } = await supabase
      .from('sprints')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', sprintId)
      .select('*')
      .single();

    if (error) throw error;
    return data as ISprint;
  },

  delete: async (sprintId: string): Promise<void> => {
    const { error } = await supabase
      .from('sprints')
      .delete()
      .eq('id', sprintId);

    if (error) throw error;
  },

  start: async (
    sprintId: string,
    projectId: string,
    payload: {
      name: string;
      goal?: string | null;
      start_date: string;
      end_date: string;
    }
  ): Promise<ISprint> => {
    // Ensure no other active sprint exists for this project
    const { data: existingActive, error: activeCheckError } = await supabase
      .from('sprints')
      .select('id, name')
      .eq('project_id', projectId)
      .eq('status', 'active')
      .neq('id', sprintId);

    if (activeCheckError) throw activeCheckError;
    if (existingActive && existingActive.length > 0) {
      throw new Error(
        `Sprint "${existingActive[0].name}" is already active. Complete it before starting another sprint.`
      );
    }

    const { data, error } = await supabase
      .from('sprints')
      .update({
        name: payload.name,
        goal: payload.goal ?? null,
        start_date: payload.start_date,
        end_date: payload.end_date,
        status: 'active',
        updated_at: new Date().toISOString(),
      })
      .eq('id', sprintId)
      .select('*')
      .single();

    if (error) throw error;
    return data as ISprint;
  },

  complete: async (
    sprintId: string,
    incompleteTaskIds: string[],
    moveTargetSprintId: string | null
  ): Promise<ISprint> => {
    // Move incomplete tasks first so nothing is stranded in a completed sprint
    if (incompleteTaskIds.length > 0) {
      const { error: moveError } = await supabase
        .from('tasks')
        .update({
          sprint_id: moveTargetSprintId,
          updated_at: new Date().toISOString(),
        })
        .in('id', incompleteTaskIds);

      if (moveError) throw moveError;
    }

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('sprints')
      .update({
        status: 'completed',
        completed_at: now,
        updated_at: now,
      })
      .eq('id', sprintId)
      .select('*')
      .single();

    if (error) throw error;
    return data as ISprint;
  },

  assignTaskToSprint: async (
    taskId: string,
    sprintId: string | null
  ): Promise<void> => {
    const { error } = await supabase
      .from('tasks')
      .update({
        sprint_id: sprintId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', taskId);

    if (error) throw error;
  },
};
