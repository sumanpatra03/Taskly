import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pms } from '@/utils/pms';

export const useModulesQueries = (projectId: string) => {
  const qc = useQueryClient();

  const { data: modulesList = [], isLoading: isLoadingModules } = useQuery({
    queryKey: ['project-modules', projectId],
    queryFn: () => pms.modules.getAll(projectId),
    enabled: !!projectId,
  });

  const { data: featuresList = [], isLoading: isLoadingFeatures } = useQuery({
    queryKey: ['project-features', projectId],
    queryFn: () => pms.features.getAll(projectId),
    enabled: !!projectId,
  });

  const { data: apiDocsList = [], isLoading: isLoadingApiDocs } = useQuery({
    queryKey: ['project-api-docs', projectId],
    queryFn: () => pms.apiDocs.getAll(projectId),
    enabled: !!projectId,
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['project-modules', projectId] });
    qc.invalidateQueries({ queryKey: ['project-features', projectId] });
    qc.invalidateQueries({ queryKey: ['project-api-docs', projectId] });
  };

  const { mutateAsync: createModule, isPending: isCreatingModule } = useMutation({
    mutationFn: pms.modules.create,
    onSuccess: invalidateAll,
  });

  const { mutateAsync: updateModule, isPending: isUpdatingModule } = useMutation({
    mutationFn: ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<Pick<IModule, 'name' | 'description'>>;
    }) => pms.modules.update(id, updates),
    onSuccess: invalidateAll,
  });

  const { mutateAsync: deleteModule } = useMutation({
    mutationFn: pms.modules.delete,
    onSuccess: invalidateAll,
  });

  const { mutateAsync: createFeature, isPending: isCreatingFeature } = useMutation({
    mutationFn: pms.features.create,
    onSuccess: invalidateAll,
  });

  const { mutateAsync: updateFeature, isPending: isUpdatingFeature } = useMutation({
    mutationFn: ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<
        Pick<
          IFeature,
          'module_id' | 'title' | 'description' | 'planned' | 'frontend_doc' | 'backend_doc'
        >
      >;
    }) => pms.features.update(id, updates),
    onSuccess: invalidateAll,
  });

  const { mutateAsync: deleteFeature } = useMutation({
    mutationFn: pms.features.delete,
    onSuccess: invalidateAll,
  });

  const { mutateAsync: createApiDoc, isPending: isCreatingApiDoc } = useMutation({
    mutationFn: pms.apiDocs.create,
    onSuccess: invalidateAll,
  });

  const { mutateAsync: updateApiDoc, isPending: isUpdatingApiDoc } = useMutation({
    mutationFn: ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<
        Pick<
          IApiDoc,
          'name' | 'endpoint' | 'method' | 'auth_required' | 'description' | 'parameters' | 'response' | 'notes'
        >
      >;
    }) => pms.apiDocs.update(id, updates),
    onSuccess: invalidateAll,
  });

  const { mutateAsync: deleteApiDoc } = useMutation({
    mutationFn: pms.apiDocs.delete,
    onSuccess: invalidateAll,
  });

  return {
    modulesList,
    featuresList,
    apiDocsList,
    isLoadingModules,
    isLoadingFeatures,
    isLoadingApiDocs,
    createModule,
    isCreatingModule,
    updateModule,
    isUpdatingModule,
    deleteModule,
    createFeature,
    isCreatingFeature,
    updateFeature,
    isUpdatingFeature,
    deleteFeature,
    createApiDoc,
    isCreatingApiDoc,
    updateApiDoc,
    isUpdatingApiDoc,
    deleteApiDoc,
  };
};

export const useTaskAssigneeRoles = (taskId: string) => {
  const qc = useQueryClient();

  const { data: assigneeRoles = [] } = useQuery({
    queryKey: ['task-assignee-roles', taskId],
    queryFn: () => pms.assigneeRoles.getByTask(taskId),
    enabled: !!taskId,
  });

  const { mutateAsync: updateAssigneeRole } = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: AssignmentRole }) =>
      pms.assigneeRoles.updateRole(taskId, userId, role),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['task-assignee-roles', taskId] });
      qc.invalidateQueries({ queryKey: ['my-tasks'] });
    },
  });

  return { assigneeRoles, updateAssigneeRole };
};

export const useTestCasesQueries = (projectId: string, taskId?: string) => {
  const qc = useQueryClient();

  const { data: taskTestCases = [], isLoading: isLoadingTaskTestCases } =
    useQuery({
      queryKey: ['task-test-cases', taskId],
      queryFn: () => pms.testCases.getByTask(taskId!),
      enabled: !!taskId,
    });

  const { data: projectTestCases = [], isLoading: isLoadingProjectTestCases } =
    useQuery({
      queryKey: ['project-test-cases', projectId],
      queryFn: () => pms.testCases.getByProject(projectId),
      enabled: !!projectId && !taskId,
    });

  const invalidate = () => {
    if (taskId) qc.invalidateQueries({ queryKey: ['task-test-cases', taskId] });
    qc.invalidateQueries({ queryKey: ['project-test-cases', projectId] });
  };

  const { mutateAsync: createTestCase, isPending: isCreatingTestCase } =
    useMutation({
      mutationFn: pms.testCases.create,
      onSuccess: invalidate,
    });

  const { mutateAsync: updateTestCase, isPending: isUpdatingTestCase } =
    useMutation({
      mutationFn: ({
        id,
        updates,
      }: {
        id: string;
        updates: Parameters<typeof pms.testCases.update>[1];
      }) => pms.testCases.update(id, updates),
      onSuccess: invalidate,
    });

  const { mutateAsync: deleteTestCase } = useMutation({
    mutationFn: pms.testCases.delete,
    onSuccess: invalidate,
  });

  return {
    taskTestCases,
    projectTestCases,
    isLoadingTaskTestCases,
    isLoadingProjectTestCases,
    createTestCase,
    isCreatingTestCase,
    updateTestCase,
    isUpdatingTestCase,
    deleteTestCase,
  };
};

export const useReviewsQueries = (projectId: string, taskId?: string) => {
  const qc = useQueryClient();

  const { data: taskReviews = [], isLoading: isLoadingTaskReviews } = useQuery({
    queryKey: ['task-reviews', taskId],
    queryFn: () => pms.reviews.getByTask(taskId!),
    enabled: !!taskId,
  });

  const { data: projectReviews = [], isLoading: isLoadingProjectReviews } =
    useQuery({
      queryKey: ['project-reviews', projectId],
      queryFn: () => pms.reviews.getByProject(projectId),
      enabled: !!projectId && !taskId,
    });

  const invalidate = () => {
    if (taskId) qc.invalidateQueries({ queryKey: ['task-reviews', taskId] });
    qc.invalidateQueries({ queryKey: ['project-reviews', projectId] });
  };

  const { mutateAsync: createReview, isPending: isCreatingReview } =
    useMutation({
      mutationFn: pms.reviews.create,
      onSuccess: invalidate,
    });

  const { mutateAsync: updateReview, isPending: isUpdatingReview } =
    useMutation({
      mutationFn: ({
        id,
        updates,
      }: {
        id: string;
        updates: Parameters<typeof pms.reviews.update>[1];
      }) => pms.reviews.update(id, updates),
      onSuccess: invalidate,
    });

  const { mutateAsync: deleteReview } = useMutation({
    mutationFn: pms.reviews.delete,
    onSuccess: invalidate,
  });

  return {
    taskReviews,
    projectReviews,
    isLoadingTaskReviews,
    isLoadingProjectReviews,
    createReview,
    isCreatingReview,
    updateReview,
    isUpdatingReview,
    deleteReview,
  };
};

export const useTimeSheetsQueries = (options: {
  projectId?: string;
  taskId?: string;
  userId?: string;
}) => {
  const { projectId, taskId, userId } = options;
  const qc = useQueryClient();

  const { data: taskTimeSheets = [], isLoading: isLoadingTaskTimeSheets } =
    useQuery({
      queryKey: ['task-time-sheets', taskId],
      queryFn: () => pms.timeSheets.getByTask(taskId!),
      enabled: !!taskId,
    });

  const {
    data: projectTimeSheets = [],
    isLoading: isLoadingProjectTimeSheets,
  } = useQuery({
    queryKey: ['project-time-sheets', projectId],
    queryFn: () => pms.timeSheets.getByProject(projectId!),
    enabled: !!projectId && !taskId,
  });

  const { data: myTimeSheets = [], isLoading: isLoadingMyTimeSheets } =
    useQuery({
      queryKey: ['my-time-sheets', userId],
      queryFn: () => pms.timeSheets.getMine(userId!),
      enabled: !!userId && !projectId && !taskId,
    });

  const invalidate = () => {
    if (taskId) qc.invalidateQueries({ queryKey: ['task-time-sheets', taskId] });
    if (projectId)
      qc.invalidateQueries({ queryKey: ['project-time-sheets', projectId] });
    qc.invalidateQueries({ queryKey: ['my-time-sheets'] });
    qc.invalidateQueries({ queryKey: ['project-time-sheets'] });
  };

  const { mutateAsync: createTimeSheet, isPending: isCreatingTimeSheet } =
    useMutation({
      mutationFn: pms.timeSheets.create,
      onSuccess: invalidate,
    });

  const { mutateAsync: deleteTimeSheet } = useMutation({
    mutationFn: pms.timeSheets.delete,
    onSuccess: invalidate,
  });

  return {
    taskTimeSheets,
    projectTimeSheets,
    myTimeSheets,
    isLoadingTaskTimeSheets,
    isLoadingProjectTimeSheets,
    isLoadingMyTimeSheets,
    createTimeSheet,
    isCreatingTimeSheet,
    deleteTimeSheet,
  };
};

export const useKnowledgeBaseQueries = (projectId?: string) => {
  const qc = useQueryClient();

  const { data: docsList = [], isLoading: isLoadingDocs } = useQuery({
    queryKey: projectId ? ['knowledge-base', projectId] : ['knowledge-base', 'all'],
    queryFn: () =>
      projectId
        ? pms.knowledgeBase.getForProject(projectId)
        : pms.knowledgeBase.getAllAccessible(),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['knowledge-base'] });
  };

  const { mutateAsync: createDoc, isPending: isCreatingDoc } = useMutation({
    mutationFn: pms.knowledgeBase.create,
    onSuccess: invalidate,
  });

  const { mutateAsync: updateDoc, isPending: isUpdatingDoc } = useMutation({
    mutationFn: ({
      id,
      updates,
    }: {
      id: string;
      updates: Parameters<typeof pms.knowledgeBase.update>[1];
    }) => pms.knowledgeBase.update(id, updates),
    onSuccess: invalidate,
  });

  const { mutateAsync: deleteDoc } = useMutation({
    mutationFn: pms.knowledgeBase.delete,
    onSuccess: invalidate,
  });

  return {
    docsList,
    isLoadingDocs,
    createDoc,
    isCreatingDoc,
    updateDoc,
    isUpdatingDoc,
    deleteDoc,
  };
};

export const useMyTasksQuery = (userId?: string) => {
  return useQuery({
    queryKey: ['my-tasks', userId],
    queryFn: () => pms.myTasks.getAll(userId!),
    enabled: !!userId,
  });
};
