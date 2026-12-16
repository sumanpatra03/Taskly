'use client';

import React, { useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { History, Loader2, Plus, Search } from 'lucide-react';
import { useProjectQueries } from '@/hooks/useProjectQueries';
import { useSprintQueries } from '@/hooks/useSprintQueries';
import { useProjectAccess } from '@/hooks/useProjectAccess';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { ProjectAction } from '@/consts';
import { tasks as tasksUtils } from '@/utils/tasks';
import { getLowestColumnPosition, sortTasks } from '@/utils/sort';
import { getSprintStats } from '@/lib/sprint-helpers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { primaryBtnStyles } from '@/app/commonStyles';
import { cn } from '@/lib/utils';
import { TaskDetailsProvider } from '../Board/TaskDetailsContext';
import { TaskDetailsDrawer } from '../Board/TaskDetailsDrawer';
import { SprintSection } from './SprintSection';
import { BacklogTaskRow } from './BacklogTaskRow';
import {
  CompleteSprintDialog,
  EditSprintDialog,
  StartSprintDialog,
} from './SprintModals';
import { DeleteConfirmation } from '@/components/DeleteConfirmation';
import { PageLoader } from '@/components/PageLoader';

interface BacklogProps {
  projectId: string;
  projectName: string;
  statuses: IStatus[];
}

export const Backlog = ({ projectId, projectName, statuses }: BacklogProps) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useCurrentUser();
  const { can } = useProjectAccess({ projectId });
  const canEdit = can(ProjectAction.UPDATE_TASKS);
  const canCreate = can(ProjectAction.CREATE_TASKS);

  const { projectTasks, isLoadingTasks, reloadProjectTasks } =
    useProjectQueries(projectId);
  const {
    sprintsList,
    activeSprint,
    plannedSprints,
    completedSprints,
    isLoadingSprints,
    createSprint,
    isCreatingSprint,
    updateSprint,
    deleteSprint,
    isDeletingSprint,
    startSprint,
    completeSprint,
    moveTaskToSprint,
  } = useSprintQueries(projectId);

  const [searchQuery, setSearchQuery] = useState('');
  const [showCompletedSprints, setShowCompletedSprints] = useState(false);
  const [activeDragTask, setActiveDragTask] = useState<ITaskWithOptions | null>(
    null
  );

  // Modal states
  const [sprintToStart, setSprintToStart] = useState<ISprint | null>(null);
  const [sprintToEdit, setSprintToEdit] = useState<ISprint | null>(null);
  const [sprintToComplete, setSprintToComplete] = useState<ISprint | null>(null);
  const [sprintToDelete, setSprintToDelete] = useState<ISprint | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const sortedTasks = useMemo(
    () => sortTasks([...(projectTasks || [])]),
    [projectTasks]
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedTasks;
    return sortedTasks.filter((t) =>
      (t.title || '').toLowerCase().includes(q)
    );
  }, [sortedTasks, searchQuery]);

  const activeSprintIdsSet = useMemo(
    () => new Set(sprintsList.map((s) => s.id)),
    [sprintsList]
  );

  const getTasksForSprint = (sprintId: string) =>
    filteredTasks.filter((t) => t.sprint_id === sprintId);

  const backlogTasks = useMemo(
    () =>
      filteredTasks.filter(
        (t) => !t.sprint_id || !activeSprintIdsSet.has(t.sprint_id)
      ),
    [filteredTasks, activeSprintIdsSet]
  );

  const handleTaskUpdate = async (
    taskId: string,
    updates: Partial<ITaskWithOptions>
  ) => {
    if ('labels' in updates || 'size' in updates || 'priority' in updates) {
      await reloadProjectTasks();
    } else {
      queryClient.setQueryData<ITaskWithOptions[]>(
        ['project-tasks', projectId],
        (prev) =>
          prev
            ? prev.map((t) => (t.id === taskId ? { ...t, ...updates } : t))
            : prev
      );
    }
  };

  const handleCreateSprint = async () => {
    try {
      const nextNum = sprintsList.length + 1;
      await createSprint({ name: `Sprint ${nextNum}` });
      toast({
        title: 'Sprint created',
        description: `Sprint ${nextNum} added to your backlog.`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to create sprint.',
      });
    }
  };

  const handleMoveTaskToSprint = async (
    taskId: string,
    targetSprintId: string | null
  ) => {
    const previousTasks = projectTasks;
    queryClient.setQueryData<ITaskWithOptions[]>(
      ['project-tasks', projectId],
      (prev) =>
        prev
          ? prev.map((t) =>
              t.id === taskId ? { ...t, sprint_id: targetSprintId } : t
            )
          : prev
    );

    try {
      await moveTaskToSprint({ taskId, sprintId: targetSprintId });
    } catch {
      queryClient.setQueryData(['project-tasks', projectId], previousTasks);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to move issue to sprint.',
      });
    }
  };

  const handleCreateTask = async (title: string, sprintId: string | null) => {
    const defaultStatus = statuses[0];
    if (!defaultStatus) {
      toast({
        variant: 'destructive',
        title: 'No status columns',
        description: 'Please create at least one status column first.',
      });
      return;
    }
    if (!user?.id) return;

    try {
      const statusTasks = (projectTasks || []).filter(
        (t) => t.status_id === defaultStatus.id
      );
      const newPosition = getLowestColumnPosition(statusTasks);
      await tasksUtils.create({
        project_id: projectId,
        status_id: defaultStatus.id,
        sprint_id: sprintId,
        title,
        description: '',
        created_by: user.id,
        statusPosition: newPosition,
      });
      await reloadProjectTasks();
      toast({
        title: 'Issue created',
        description: sprintId
          ? 'Issue added to sprint.'
          : 'Issue added to backlog.',
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to create issue.',
      });
    }
  };

  const handleDeleteSprint = async () => {
    if (!sprintToDelete) return;
    try {
      await deleteSprint(sprintToDelete.id);
      toast({
        title: 'Sprint deleted',
        description: `"${sprintToDelete.name}" was deleted and its issues moved to Backlog.`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to delete sprint.',
      });
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    if (event.active.data.current?.type === 'backlog-task') {
      setActiveDragTask(event.active.data.current.task as ITaskWithOptions);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragTask(null);

    if (!over || active.data.current?.type !== 'backlog-task') return;
    const task = active.data.current.task as ITaskWithOptions;
    if (over.data.current?.type !== 'sprint-container') return;

    const targetSprintId =
      (over.data.current.sprintId as string | null) ?? null;
    if ((task.sprint_id ?? null) === targetSprintId || !task.id) return;

    await handleMoveTaskToSprint(task.id, targetSprintId);
  };

  const sprintToCompleteTasks = sprintToComplete
    ? sortedTasks.filter((t) => t.sprint_id === sprintToComplete.id)
    : [];
  const completeStats = getSprintStats(sprintToCompleteTasks, statuses);
  const incompleteTaskIdsForModal = sprintToCompleteTasks
    .filter((t) => {
      const st = statuses.find((s) => s.id === t.status_id);
      const label = st?.label?.trim().toLowerCase();
      return (
        label !== 'done' &&
        label !== 'completed' &&
        label !== 'closed' &&
        label !== 'complete'
      );
    })
    .map((t) => t.id!)
    .filter(Boolean);

  return (
    <TaskDetailsProvider onTaskUpdate={handleTaskUpdate}>
      <div className="max-w-6xl mx-auto py-5 px-4 space-y-6">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search backlog & sprints..."
              className="h-9 pl-8 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            {completedSprints.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCompletedSprints((prev) => !prev)}
                className="h-9 text-xs gap-1.5"
              >
                <History className="w-3.5 h-3.5" />
                {showCompletedSprints ? 'Hide' : 'Show'} completed (
                {completedSprints.length})
              </Button>
            )}

            {canEdit && (
              <Button
                onClick={handleCreateSprint}
                disabled={isCreatingSprint}
                className={cn(primaryBtnStyles, 'h-9 px-3.5 text-xs gap-1.5')}
              >
                {isCreatingSprint ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Create Sprint
              </Button>
            )}
          </div>
        </div>

        {isLoadingSprints || (isLoadingTasks && !projectTasks) ? (
          <PageLoader label="Loading sprints & backlog..." />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={() => setActiveDragTask(null)}
          >
            <div className="space-y-5">
              {/* Active Sprint */}
              {activeSprint && (
                <SprintSection
                  droppableId={`sprint-${activeSprint.id}`}
                  title={activeSprint.name}
                  sprint={activeSprint}
                  tasks={getTasksForSprint(activeSprint.id)}
                  allSprints={sprintsList}
                  statuses={statuses}
                  projectName={projectName}
                  canEdit={canEdit || canCreate}
                  onCompleteSprint={(s) => setSprintToComplete(s)}
                  onEditSprint={(s) => setSprintToEdit(s)}
                  onDeleteSprint={(s) => setSprintToDelete(s)}
                  onMoveTaskToSprint={handleMoveTaskToSprint}
                  onCreateTask={handleCreateTask}
                />
              )}

              {/* Planned Sprints */}
              {plannedSprints.map((sprint) => (
                <SprintSection
                  key={sprint.id}
                  droppableId={`sprint-${sprint.id}`}
                  title={sprint.name}
                  sprint={sprint}
                  tasks={getTasksForSprint(sprint.id)}
                  allSprints={sprintsList}
                  statuses={statuses}
                  projectName={projectName}
                  canEdit={canEdit || canCreate}
                  hasAnotherActiveSprint={!!activeSprint}
                  onStartSprint={(s) => setSprintToStart(s)}
                  onEditSprint={(s) => setSprintToEdit(s)}
                  onDeleteSprint={(s) => setSprintToDelete(s)}
                  onMoveTaskToSprint={handleMoveTaskToSprint}
                  onCreateTask={handleCreateTask}
                />
              ))}

              {/* Backlog */}
              <SprintSection
                droppableId="backlog-container"
                title="Backlog"
                isBacklog
                tasks={backlogTasks}
                allSprints={sprintsList}
                statuses={statuses}
                projectName={projectName}
                canEdit={canEdit || canCreate}
                onMoveTaskToSprint={handleMoveTaskToSprint}
                onCreateTask={handleCreateTask}
              />

              {/* Completed Sprints History */}
              {showCompletedSprints && completedSprints.length > 0 && (
                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Completed Sprints
                  </h4>
                  {completedSprints.map((sprint) => (
                    <SprintSection
                      key={sprint.id}
                      droppableId={`sprint-completed-${sprint.id}`}
                      title={sprint.name}
                      sprint={sprint}
                      tasks={getTasksForSprint(sprint.id)}
                      allSprints={sprintsList}
                      statuses={statuses}
                      projectName={projectName}
                      canEdit={false}
                      defaultExpanded={false}
                    />
                  ))}
                </div>
              )}
            </div>

            {typeof document !== 'undefined' &&
              createPortal(
                <DragOverlay>
                  {activeDragTask && (
                    <BacklogTaskRow
                      task={activeDragTask}
                      projectName={projectName}
                      statuses={statuses}
                      sprints={sprintsList}
                      canEdit={false}
                      isDragOverlay
                    />
                  )}
                </DragOverlay>,
                document.body
              )}
          </DndContext>
        )}

        <TaskDetailsDrawer />

        <StartSprintDialog
          sprint={sprintToStart}
          open={!!sprintToStart}
          onOpenChange={(open) => !open && setSprintToStart(null)}
          onConfirm={async (payload) => {
            if (!sprintToStart) return;
            try {
              await startSprint({ sprintId: sprintToStart.id, ...payload });
              toast({
                title: 'Sprint started',
                description: `"${payload.name}" is now active on the Board.`,
              });
            } catch (err) {
              toast({
                variant: 'destructive',
                title: 'Cannot start sprint',
                description:
                  err instanceof Error ? err.message : 'Failed to start sprint.',
              });
            }
          }}
        />

        <EditSprintDialog
          sprint={sprintToEdit}
          open={!!sprintToEdit}
          onOpenChange={(open) => !open && setSprintToEdit(null)}
          onConfirm={async (updates) => {
            if (!sprintToEdit) return;
            try {
              await updateSprint({ sprintId: sprintToEdit.id, updates });
              toast({
                title: 'Sprint updated',
                description: 'Sprint details saved.',
              });
            } catch {
              toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Failed to update sprint.',
              });
            }
          }}
        />

        <CompleteSprintDialog
          sprint={sprintToComplete}
          completedCount={completeStats.completedCount}
          incompleteCount={completeStats.incompleteCount}
          plannedSprints={plannedSprints}
          open={!!sprintToComplete}
          onOpenChange={(open) => !open && setSprintToComplete(null)}
          onConfirm={async (moveTargetSprintId) => {
            if (!sprintToComplete) return;
            try {
              await completeSprint({
                sprintId: sprintToComplete.id,
                incompleteTaskIds: incompleteTaskIdsForModal,
                moveTargetSprintId,
              });
              toast({
                title: 'Sprint completed',
                description: `"${sprintToComplete.name}" has been completed.`,
              });
            } catch {
              toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Failed to complete sprint.',
              });
            }
          }}
        />

        <DeleteConfirmation
          isOpen={!!sprintToDelete}
          onClose={() => setSprintToDelete(null)}
          itemName={sprintToDelete?.name || ''}
          title={`Delete ${sprintToDelete?.name || 'sprint'}?`}
          description={`Are you sure you want to delete "${sprintToDelete?.name || ''}"? All issues currently in this sprint will safely return to your Backlog.`}
          isDeleting={isDeletingSprint}
          onConfirm={handleDeleteSprint}
        />
      </div>
    </TaskDetailsProvider>
  );
};
