import { sprints } from '@/utils/sprints';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const useSprintQueries = (projectId: string) => {
  const queryClient = useQueryClient();

  const {
    data: sprintsList = [],
    isLoading: isLoadingSprints,
    refetch: refetchSprints,
  } = useQuery<ISprint[]>({
    queryKey: ['project-sprints', projectId],
    queryFn: () => sprints.getProjectSprints(projectId),
    enabled: !!projectId,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 30,
  });

  const invalidateSprintAndTaskCaches = (taskId?: string) => {
    queryClient.invalidateQueries({ queryKey: ['project-sprints', projectId] });
    queryClient.invalidateQueries({ queryKey: ['project-tasks', projectId] });
    if (taskId) {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    }
  };

  const createSprintMutation = useMutation({
    mutationFn: (payload: {
      name: string;
      goal?: string | null;
      start_date?: string | null;
      end_date?: string | null;
    }) => sprints.create(projectId, payload),
    onSuccess: () => invalidateSprintAndTaskCaches(),
  });

  const updateSprintMutation = useMutation({
    mutationFn: ({
      sprintId,
      updates,
    }: {
      sprintId: string;
      updates: Partial<
        Pick<
          ISprint,
          'name' | 'goal' | 'status' | 'start_date' | 'end_date' | 'completed_at'
        >
      >;
    }) => sprints.update(sprintId, updates),
    onSuccess: () => invalidateSprintAndTaskCaches(),
  });

  const deleteSprintMutation = useMutation({
    mutationFn: (sprintId: string) => sprints.delete(sprintId),
    onSuccess: () => invalidateSprintAndTaskCaches(),
  });

  const startSprintMutation = useMutation({
    mutationFn: ({
      sprintId,
      name,
      goal,
      start_date,
      end_date,
    }: {
      sprintId: string;
      name: string;
      goal?: string | null;
      start_date: string;
      end_date: string;
    }) => sprints.start(sprintId, projectId, { name, goal, start_date, end_date }),
    onSuccess: () => invalidateSprintAndTaskCaches(),
  });

  const completeSprintMutation = useMutation({
    mutationFn: ({
      sprintId,
      incompleteTaskIds,
      moveTargetSprintId,
    }: {
      sprintId: string;
      incompleteTaskIds: string[];
      moveTargetSprintId: string | null;
    }) => sprints.complete(sprintId, incompleteTaskIds, moveTargetSprintId),
    onSuccess: () => invalidateSprintAndTaskCaches(),
  });

  const moveTaskToSprintMutation = useMutation({
    mutationFn: ({
      taskId,
      sprintId,
    }: {
      taskId: string;
      sprintId: string | null;
    }) => sprints.assignTaskToSprint(taskId, sprintId),
    onSuccess: (_, variables) => invalidateSprintAndTaskCaches(variables.taskId),
  });

  const activeSprint =
    sprintsList.find((sprint) => sprint.status === 'active') || null;
  const plannedSprints = sprintsList.filter(
    (sprint) => sprint.status === 'planned'
  );
  const completedSprints = sprintsList.filter(
    (sprint) => sprint.status === 'completed'
  );

  return {
    sprintsList,
    activeSprint,
    plannedSprints,
    completedSprints,
    isLoadingSprints,
    refetchSprints,
    createSprint: createSprintMutation.mutateAsync,
    isCreatingSprint: createSprintMutation.isPending,
    updateSprint: updateSprintMutation.mutateAsync,
    isUpdatingSprint: updateSprintMutation.isPending,
    deleteSprint: deleteSprintMutation.mutateAsync,
    isDeletingSprint: deleteSprintMutation.isPending,
    startSprint: startSprintMutation.mutateAsync,
    isStartingSprint: startSprintMutation.isPending,
    completeSprint: completeSprintMutation.mutateAsync,
    isCompletingSprint: completeSprintMutation.isPending,
    moveTaskToSprint: moveTaskToSprintMutation.mutateAsync,
    isMovingTaskToSprint: moveTaskToSprintMutation.isPending,
  };
};
