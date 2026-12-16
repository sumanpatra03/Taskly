import { taskLinks } from '@/utils/taskLinks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const useTaskLinkQueries = (taskId: string, projectId?: string) => {
  const queryClient = useQueryClient();

  const { data: linksList = [], isLoading: isLoadingLinks } = useQuery<
    ITaskLink[]
  >({
    queryKey: ['task-links', taskId],
    queryFn: () => taskLinks.getForTask(taskId),
    enabled: !!taskId,
    staleTime: 1000 * 60 * 5,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['task-links', taskId] });
    if (projectId) {
      queryClient.invalidateQueries({
        queryKey: ['project-blocked-links', projectId],
      });
    }
  };

  const createLinkMutation = useMutation({
    mutationFn: (payload: {
      source_task_id: string;
      target_task_id: string;
      link_type: TaskLinkType;
      created_by?: string;
    }) => taskLinks.create(payload),
    onSuccess: invalidate,
  });

  const deleteLinkMutation = useMutation({
    mutationFn: (linkId: string) => taskLinks.delete(linkId),
    onSuccess: invalidate,
  });

  return {
    linksList,
    isLoadingLinks,
    createLink: createLinkMutation.mutateAsync,
    isCreatingLink: createLinkMutation.isPending,
    deleteLink: deleteLinkMutation.mutateAsync,
    isDeletingLink: deleteLinkMutation.isPending,
  };
};

export const useProjectBlockedLinks = (
  projectId: string,
  taskIds: string[]
) => {
  const { data: blockedLinks = [] } = useQuery<ITaskLink[]>({
    queryKey: ['project-blocked-links', projectId, taskIds.join(',')],
    queryFn: () => taskLinks.getForProjectTasks(taskIds),
    enabled: !!projectId && taskIds.length > 0,
    staleTime: 1000 * 60 * 5,
  });

  return blockedLinks;
};
