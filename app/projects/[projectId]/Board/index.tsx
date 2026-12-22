'use client';
import { secondaryBtnStyles } from '@/app/commonStyles';
import { CreateCustomFieldOptionModal } from '@/components/CreateCustomFieldOptionModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { ProjectAction } from '@/consts';
import { useProjectAccess } from '@/hooks/useProjectAccess';
import { useProjectQueries } from '@/hooks/useProjectQueries';
import { useSprintQueries } from '@/hooks/useSprintQueries';
import { useProjectBlockedLinks } from '@/hooks/useTaskLinkQueries';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useProjectOwner } from '@/hooks/useProjectOwner';
import {
  formatSprintDateRange,
  getSprintStats,
  isDoneStatusLabel,
} from '@/lib/sprint-helpers';
import { cn } from '@/lib/utils';
import { columns as columnsUtils } from '@/utils/columns';
import { getColumnSortedTasks, sortTasks } from '@/utils/sort';
import { closestCorners, DndContext, DragOverlay } from '@dnd-kit/core';
import {
  Calendar,
  CheckCircle2,
  Eye,
  ListTodo,
  Loader2,
  Plus,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { ColumnContainer } from './ColumnContainer';
import { TaskDetailsProvider } from './TaskDetailsContext';
import { TaskDetailsDrawer } from './TaskDetailsDrawer';
import { TaskItem } from './TaskItem';
import { useBoardDragAndDrop } from './useBoardDragAndDrop';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CompleteSprintDialog } from '../Backlog/SprintModals';
import { PageLoader } from '@/components/PageLoader';
import {
  defaultTaskFilters,
  filterProjectTasks,
  TaskFilterBar,
  TaskFilters,
} from '../components/TaskFilterBar';

interface Props {
  projectId: string;
  projectName: string;
  statuses: IStatus[];
  onSwitchToBacklog?: () => void;
}

export const Board: React.FC<Props> = ({
  projectId,
  projectName,
  statuses,
  onSwitchToBacklog,
}) => {
  const { can } = useProjectAccess({ projectId });
  const [columns, setColumns] = useState(statuses);
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [showAllTasks, setShowAllTasks] = useState(false);
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [filters, setFilters] = useState<TaskFilters>(defaultTaskFilters);
  const queryClient = useQueryClient();
  const { user } = useCurrentUser();
  const { owner } = useProjectOwner(projectId);
  const {
    projectTasks,
    isLoadingTasks,
    members,
    priorities,
    labels,
    reloadProjectTasks,
  } = useProjectQueries(projectId);
  const { activeSprint, plannedSprints, completeSprint } =
    useSprintQueries(projectId);
  const [tasks, setTasks] = useState<ITaskWithOptions[]>(projectTasks || []);

  const {
    activeTask,
    sensors,
    overColumnId,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragCancel,
  } = useBoardDragAndDrop();

  useEffect(() => {
    setTasks(projectTasks || []);
  }, [projectTasks]);

  const sortedTasks = sortTasks(tasks);

  const sprintFilteredTasks =
    activeSprint && !showAllTasks
      ? sortedTasks.filter((t) => t.sprint_id === activeSprint.id)
      : sortedTasks;

  const visibleBoardTasks = filterProjectTasks(
    sprintFilteredTasks,
    filters,
    user?.id,
    columns
  );

  const allMembers = React.useMemo(() => {
    if (!members || !owner) return members || [];
    return members.some((m) => m.id === owner.id)
      ? members
      : [owner, ...members];
  }, [members, owner]);

  const allTaskIds = React.useMemo(
    () => sortedTasks.map((t) => t.id!).filter(Boolean),
    [sortedTasks]
  );
  const incomingBlockLinks = useProjectBlockedLinks(projectId, allTaskIds);
  const blockedTaskIds = React.useMemo(() => {
    const taskById = new Map(sortedTasks.map((t) => [t.id, t]));
    const statusById = new Map(columns.map((c) => [c.id, c]));
    const blocked = new Set<string>();
    for (const link of incomingBlockLinks) {
      const blocker = taskById.get(link.source_task_id);
      const blockerStatus = blocker?.status_id
        ? statusById.get(blocker.status_id)
        : undefined;
      if (!isDoneStatusLabel(blockerStatus?.label)) {
        blocked.add(link.target_task_id);
      }
    }
    return blocked;
  }, [incomingBlockLinks, sortedTasks, columns]);

  const getColumnTasks = (statusId: string) => {
    return getColumnSortedTasks(visibleBoardTasks, statusId);
  };

  const handleTaskCreated = (newTask: ITaskWithOptions) => {
    setTasks((prev) => [...prev, newTask]);
    queryClient.setQueryData<ITaskWithOptions[]>(
      ['project-tasks', projectId],
      (prev) => (prev ? [...prev, newTask] : [newTask])
    );
  };

  const handleColumnUpdate = (updatedColumn: IStatus) => {
    setColumns((prev) =>
      prev.map((status) =>
        status.id === updatedColumn.id ? updatedColumn : status
      )
    );
  };

  const handleColumnDelete = (columnId: string) => {
    setColumns((prev) => prev.filter((status) => status.id !== columnId));
  };

  const handleColumnHide = (columnId: string) => {
    setHiddenColumns((prev) => new Set([...prev, columnId]));
  };

  const handleShowHiddenColumns = () => {
    setHiddenColumns(new Set());
  };

  const visibleColumns = columns.filter(
    (column) => !hiddenColumns.has(column.id)
  );

  const handleCreateColumn = async (data: Omit<ICustomFieldData, 'id'>) => {
    try {
      setIsLoading(true);
      const newColumn = await columnsUtils.createColumn(projectId, data);
      setColumns((prev) => [...prev, newColumn]);
      toast({
        title: 'Success',
        description: 'Column created successfully',
        variant: 'default',
      });
    } catch (error) {
      console.error('Error creating column:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to create column',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleTaskUpdate = async (
    taskId: string,
    updates: Partial<ITaskWithOptions>
  ) => {
    try {
      if ('labels' in updates || 'size' in updates || 'priority' in updates) {
        await reloadProjectTasks();
      } else {
        setTasks((prev) =>
          prev.map((task) =>
            task.id === taskId
              ? { ...task, ...(updates as Partial<ITaskWithOptions>) }
              : task
          )
        );
      }
    } catch (error) {
      console.error('Error updating task:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update task',
      });
    }
  };

  const activeSprintTasks = activeSprint
    ? sortedTasks.filter((t) => t.sprint_id === activeSprint.id)
    : [];
  const activeSprintStats = getSprintStats(activeSprintTasks, columns);
  const activeSprintDateRange = activeSprint
    ? formatSprintDateRange(activeSprint.start_date, activeSprint.end_date)
    : null;
  const incompleteSprintTaskIds = activeSprintTasks
    .filter((t) => {
      const st = columns.find((c) => c.id === t.status_id);
      return !isDoneStatusLabel(st?.label);
    })
    .map((t) => t.id!)
    .filter(Boolean);

  if (isLoadingTasks && tasks.length === 0) {
    return <PageLoader label="Loading board tasks..." />;
  }

  return (
    <TaskDetailsProvider onTaskUpdate={handleTaskUpdate}>
      <div className="h-[calc(100vh-200px)] relative">
        {isLoading && (
          <div className="absolute inset-0 bg-white/50 dark:bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 rounded-lg">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        )}

        {/* Active Sprint Header Bar */}
        {activeSprint ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 my-1 rounded-lg border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <Badge className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/15">
                Active Sprint
              </Badge>
              <span className="text-sm font-semibold truncate">
                {activeSprint.name}
              </span>
              {activeSprintDateRange && (
                <span className="hidden sm:inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="w-3.5 h-3.5" />
                  {activeSprintDateRange}
                </span>
              )}
              <span className="text-xs text-muted-foreground">
                • {activeSprintStats.completedPoints}/{activeSprintStats.totalPoints} SP
              </span>
              {activeSprint.goal && (
                <span
                  className="hidden lg:inline text-xs text-muted-foreground truncate max-w-md"
                  title={activeSprint.goal}
                >
                  — {activeSprint.goal}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center bg-white dark:bg-gray-950 p-0.5 rounded-md border text-[11px]">
                <button
                  type="button"
                  onClick={() => setShowAllTasks(false)}
                  className={cn(
                    'px-2 py-0.5 rounded transition-colors',
                    !showAllTasks
                      ? 'bg-primary text-primary-foreground font-medium'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Sprint ({activeSprintTasks.length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowAllTasks(true)}
                  className={cn(
                    'px-2 py-0.5 rounded transition-colors',
                    showAllTasks
                      ? 'bg-primary text-primary-foreground font-medium'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  All ({sortedTasks.length})
                </button>
              </div>

              {can(ProjectAction.UPDATE_TASKS) && (
                <Button
                  size="sm"
                  onClick={() => setIsCompleteModalOpen(true)}
                  className={cn(secondaryBtnStyles, 'h-7 px-2.5 text-xs gap-1')}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  Complete Sprint
                </Button>
              )}
            </div>
          </div>
        ) : (
          plannedSprints.length > 0 &&
          onSwitchToBacklog && (
            <div className="flex items-center justify-between gap-2 px-4 py-1.5 my-1 rounded-lg border bg-muted/30 text-xs text-muted-foreground">
              <span>
                No active sprint — viewing all board issues ({sortedTasks.length}).
              </span>
              <button
                type="button"
                onClick={onSwitchToBacklog}
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                <ListTodo className="w-3.5 h-3.5" />
                Start a sprint in Backlog
              </button>
            </div>
          )
        )}

        {hiddenColumns.size > 0 && (
          <div className="py-1">
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs gap-1.5"
              onClick={handleShowHiddenColumns}
            >
              <Eye className="w-3 h-3" />
              Show hidden columns ({hiddenColumns.size})
            </Button>
          </div>
        )}

        <TaskFilterBar
          filters={filters}
          onChange={setFilters}
          members={allMembers}
          priorities={priorities}
          labels={labels}
          showIssueTypeFilter
          totalCount={sprintFilteredTasks.length}
          filteredCount={visibleBoardTasks.length}
        />

        <div className="flex gap-1 w-full overflow-x-auto py-1">
          <div
            className={cn(
              'flex gap-3',
              hiddenColumns.size > 0 || activeSprint
                ? 'h-[calc(100vh-250px)]'
                : 'h-[calc(100vh-205px)]'
            )}
          >
            <DndContext
              onDragEnd={(event) =>
                handleDragEnd(event, sortedTasks, setTasks, columns)
              }
              onDragStart={handleDragStart}
              onDragOver={(event) => handleDragOver(event)}
              onDragCancel={handleDragCancel}
              collisionDetection={closestCorners}
              sensors={sensors}
            >
              {visibleColumns.map((column) => (
                <ColumnContainer
                  projectId={projectId}
                  key={column.id}
                  column={column}
                  can={can}
                  tasks={getColumnTasks(column.id)}
                  projectName={projectName}
                  defaultSprintId={
                    activeSprint && !showAllTasks ? activeSprint.id : null
                  }
                  blockedTaskIds={blockedTaskIds}
                  onTaskCreated={handleTaskCreated}
                  onColumnUpdate={handleColumnUpdate}
                  onColumnDelete={handleColumnDelete}
                  onColumnHide={handleColumnHide}
                  isOver={overColumnId === column.id}
                />
              ))}

              {typeof document !== 'undefined' &&
                createPortal(
                  <DragOverlay>
                    {activeTask && (
                      <TaskItem
                        item={activeTask}
                        projectName={projectName}
                        index={0}
                      />
                    )}
                  </DragOverlay>,
                  document.body
                )}
            </DndContext>
          </div>

          <CreateCustomFieldOptionModal
            title="New Column"
            handleSubmit={handleCreateColumn}
            triggerBtn={
              <Button
                className={cn(secondaryBtnStyles, 'w-8 h-8 p-2 mr-4')}
                disabled={isLoading}
              >
                <Plus />
              </Button>
            }
          />

          <TaskDetailsDrawer />
        </div>

        <CompleteSprintDialog
          sprint={activeSprint}
          completedCount={activeSprintStats.completedCount}
          incompleteCount={activeSprintStats.incompleteCount}
          plannedSprints={plannedSprints}
          open={isCompleteModalOpen}
          onOpenChange={setIsCompleteModalOpen}
          onConfirm={async (moveTargetSprintId) => {
            if (!activeSprint) return;
            try {
              await completeSprint({
                sprintId: activeSprint.id,
                incompleteTaskIds: incompleteSprintTaskIds,
                moveTargetSprintId,
              });
              toast({
                title: 'Sprint completed',
                description: `"${activeSprint.name}" has been completed.`,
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
      </div>
    </TaskDetailsProvider>
  );
};
