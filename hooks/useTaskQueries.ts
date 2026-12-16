import { tasks } from '@/utils/tasks';
import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

export interface DateUpdates {
  startDate: string | null;
  endDate: string | null;
}

export const useTaskQueries = (taskId: string) => {
  const queryClient = useQueryClient();

  // Fetch task details with all options
  const { data: task, isLoading: isLoadingTask } = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => tasks.details.get(taskId),
    enabled: !!taskId,
    staleTime: Infinity,
    gcTime: 1000 * 60 * 30,
  });

  // Update task description
  const { mutateAsync: updateDescription, isPending: isUpdatingDescription } =
    useMutation({
      mutationFn: (description: string) =>
        tasks.details.update(taskId, { description }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      },
    });

  // Update task assignees
  const { mutateAsync: updateAssignees, isPending: isUpdatingAssignees } =
    useMutation({
      mutationFn: (assigneeIds: string[]) =>
        tasks.details.update(taskId, { assignees: assigneeIds }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      },
    });

  // Update task labels
  const { mutateAsync: updateLabels, isPending: isUpdatingLabels } =
    useMutation({
      mutationFn: (labelIds: string[]) =>
        tasks.details.update(taskId, { labels: labelIds }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      },
    });

  // Update task status
  const { mutateAsync: updateStatus, isPending: isUpdatingStatus } =
    useMutation({
      mutationFn: (statusId: string) =>
        tasks.details.update(taskId, { status_id: statusId }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      },
    });

  // Update task priority
  const { mutateAsync: updatePriority, isPending: isUpdatingPriority } =
    useMutation({
      mutationFn: (priorityId: string | null) =>
        tasks.details.update(taskId, { priority: priorityId }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      },
    });

  // Update task size
  const { mutateAsync: updateSize, isPending: isUpdatingSize } = useMutation({
    mutationFn: (sizeId: string | null) =>
      tasks.details.update(taskId, { size: sizeId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    },
  });

  // Update task dates
  const { mutateAsync: updateDates, isPending: isUpdatingDates } = useMutation({
    mutationFn: (dates: DateUpdates) =>
      tasks.details.updateDates(taskId, dates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    },
  });

  // Delete task
  const { mutateAsync: deleteTask, isPending: isDeletingTask } = useMutation({
    mutationFn: () => tasks.details.delete(taskId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['project-tasks'] });
    },
  });

  // Update story points
  const { mutateAsync: updateStoryPoints, isPending: isUpdatingStoryPoints } =
    useMutation({
      mutationFn: (points: number | null) =>
        tasks.details.update(taskId, { story_points: points }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['task', taskId] });
        queryClient.invalidateQueries({ queryKey: ['project-tasks'] });
      },
    });

  // Update issue type
  const { mutateAsync: updateIssueType, isPending: isUpdatingIssueType } =
    useMutation({
      mutationFn: (issueType: IssueType) =>
        tasks.details.update(taskId, { issue_type: issueType }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['task', taskId] });
        queryClient.invalidateQueries({ queryKey: ['project-tasks'] });
      },
    });

  // Update parent task (Epic)
  const { mutateAsync: updateParentTask, isPending: isUpdatingParentTask } =
    useMutation({
      mutationFn: (parentTaskId: string | null) =>
        tasks.details.update(taskId, { parent_task_id: parentTaskId }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['task', taskId] });
        queryClient.invalidateQueries({ queryKey: ['project-tasks'] });
      },
    });

  return {
    task,
    isLoadingTask,
    updateDescription,
    isUpdatingDescription,
    updateAssignees,
    isUpdatingAssignees,
    updateLabels,
    isUpdatingLabels,
    updateStatus,
    isUpdatingStatus,
    updatePriority,
    isUpdatingPriority,
    updateSize,
    isUpdatingSize,
    updateDates,
    isUpdatingDates,
    deleteTask,
    isDeletingTask,
    updateStoryPoints,
    isUpdatingStoryPoints,
    updateIssueType,
    isUpdatingIssueType,
    updateParentTask,
    isUpdatingParentTask,
  };
};

export const prefetchTask = async (
  queryClient: QueryClient,
  taskId: string
) => {
  await queryClient.prefetchQuery({
    queryKey: ['task', taskId],
    queryFn: () => tasks.details.get(taskId),
    staleTime: Infinity,
    gcTime: 1000 * 60 * 30,
  });
};
