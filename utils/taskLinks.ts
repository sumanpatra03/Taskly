import { createClient } from './supabase/client';

const supabase = createClient();

export const taskLinks = {
  getForTask: async (taskId: string): Promise<ITaskLink[]> => {
    const { data, error } = await supabase
      .from('task_links')
      .select('*')
      .or(`source_task_id.eq.${taskId},target_task_id.eq.${taskId}`)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return (data || []) as ITaskLink[];
  },

  getForProjectTasks: async (taskIds: string[]): Promise<ITaskLink[]> => {
    if (taskIds.length === 0) return [];
    const { data, error } = await supabase
      .from('task_links')
      .select('*')
      .in('target_task_id', taskIds)
      .eq('link_type', 'blocks');

    if (error) throw error;
    return (data || []) as ITaskLink[];
  },

  create: async (payload: {
    source_task_id: string;
    target_task_id: string;
    link_type: TaskLinkType;
    created_by?: string;
  }): Promise<ITaskLink> => {
    const { data, error } = await supabase
      .from('task_links')
      .insert(payload)
      .select('*')
      .single();

    if (error) throw error;
    return data as ITaskLink;
  },

  delete: async (linkId: string): Promise<void> => {
    const { error } = await supabase
      .from('task_links')
      .delete()
      .eq('id', linkId);

    if (error) throw error;
  },
};
