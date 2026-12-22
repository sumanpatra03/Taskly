'use client';
import { useTaskDetails } from '../Board/TaskDetailsContext';
import { useProjectQueries } from '@/hooks/useProjectQueries';
import { useSprintQueries } from '@/hooks/useSprintQueries';
import { useTaskQueries, DateUpdates } from '@/hooks/useTaskQueries';
import { useModulesQueries } from '@/hooks/usePmsQueries';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isMissingSchemaError, isTaskOverdue } from '@/lib/pms-helpers';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DatePicker } from './DatePicker';
import { CustomFieldTagRenderer } from '@/components/CustomFieldTagRenderer';
import { IssueTypeIcon } from '@/components/IssueTypeIcon';
import { toast } from '@/components/ui/use-toast';
import { tasks as tasksUtils } from '@/utils/tasks';
import { Flag, Loader2 } from 'lucide-react';

export const Project = () => {
  const params = useParams();
  const projectId = params.projectId as string;
  const {
    selectedTask,
    projectName,
    updateTaskSize,
    updateTaskPriority,
    updateTaskSprint,
    updateTaskIssueType,
    updateTaskParent,
  } = useTaskDetails();
  const { projectTasks, statuses, priorities, sizes, reloadProjectTasks } =
    useProjectQueries(projectId);
  const { sprintsList, moveTaskToSprint, isMovingTaskToSprint } =
    useSprintQueries(projectId);
  const {
    task,
    updatePriority,
    isUpdatingPriority,
    updateSize,
    isUpdatingSize,
    updateDates,
    isUpdatingDates,
    updateIssueType,
    isUpdatingIssueType,
    updateParentTask,
    isUpdatingParentTask,
  } = useTaskQueries(selectedTask?.id || '');

  const calculateNewStatusPosition = (
    tasks: ITaskWithOptions[],
    newPriorityOrder: number | null,
    currentStatusId: string
  ): number => {
    const columnTasks = tasks.filter(
      (task) => task.status_id === currentStatusId
    );

    // If no priority (removing priority), place at bottom
    if (!newPriorityOrder) {
      const nonPriorityTasks = columnTasks.filter((task) => !task.priority);
      if (nonPriorityTasks.length === 0) {
        return (columnTasks[columnTasks.length - 1]?.statusPosition ?? 0) - 10;
      }
      return (
        Math.min(...nonPriorityTasks.map((t) => t.statusPosition ?? 0)) - 10
      );
    }

    // Find tasks with same or higher priority order
    const tasksWithSameOrHigherPriority = columnTasks.filter(
      (task) => (task.priority?.order ?? 0) >= newPriorityOrder
    );

    // Find tasks with same priority order
    const tasksWithSamePriority = columnTasks.filter(
      (task) => task.priority?.order === newPriorityOrder
    );

    // Find tasks with next lower priority order
    const tasksWithNextLowerPriority = columnTasks.filter(
      (task) => task.priority?.order === newPriorityOrder - 1
    );

    if (tasksWithSameOrHigherPriority.length === 0) {
      // No tasks with same or higher priority, place at top
      const maxPos =
        columnTasks.length > 0
          ? Math.max(...columnTasks.map((t) => t.statusPosition ?? 0))
          : 10000;
      return maxPos + 100;
    }

    if (tasksWithSamePriority.length > 0) {
      // Place below the last task with same priority
      const lastSamePriorityTask =
        tasksWithSamePriority[tasksWithSamePriority.length - 1];
      return (lastSamePriorityTask.statusPosition ?? 0) - 100;
    }

    if (tasksWithNextLowerPriority.length > 0) {
      // Place above the first task with next lower priority
      const firstNextLowerPriorityTask = tasksWithNextLowerPriority[0];
      return (firstNextLowerPriorityTask.statusPosition ?? 0) + 100;
    }

    // Default: place at a reasonable position
    const maxPos =
      columnTasks.length > 0
        ? Math.max(...columnTasks.map((t) => t.statusPosition ?? 0))
        : 10000;
    return maxPos + 100;
  };

  const handlePrioritySelect = async (priorityId: string | null) => {
    if (!selectedTask?.id) return;

    const priority = priorityId
      ? priorities?.find((p) => p.id === priorityId) || undefined
      : undefined;

    const newStatusPosition = calculateNewStatusPosition(
      projectTasks || [],
      priority?.order ?? null,
      selectedTask.status_id || ''
    );

    try {
      // Update both priority and position
      await tasksUtils.board.updatePosition(selectedTask.id, newStatusPosition);
      await updatePriority(priorityId || null);

      // Update local state
      updateTaskPriority?.(selectedTask.id, priority);
      await reloadProjectTasks();
    } catch {
      toast({
        title: 'Failed to update priority',
        variant: 'destructive',
      });
    }
  };

  const handleSizeSelect = async (sizeId: string | null) => {
    if (!selectedTask?.id) return;
    try {
      await updateSize(sizeId || null);
      const size = sizeId
        ? sizes?.find((s) => s.id === sizeId) || undefined
        : undefined;
      updateTaskSize?.(selectedTask.id, size);
      await reloadProjectTasks();
    } catch {
      toast({
        title: 'Failed to update size',
        variant: 'destructive',
      });
    }
  };

  const handleDateChange = async (
    type: 'startDate' | 'endDate',
    date: Date | undefined
  ) => {
    if (!selectedTask?.id) return;

    const updates: DateUpdates = {
      startDate:
        type === 'startDate'
          ? date?.toISOString() || null
          : (task?.startDate as any) || null,
      endDate:
        type === 'endDate'
          ? date?.toISOString() || null
          : (task?.endDate as any) || null,
    };
    try {
      await updateDates(updates);
    } catch {
      toast({
        title: 'Failed to update dates',
        variant: 'destructive',
      });
    }
  };

  const currentStatus = statuses?.find((s) => s.id === task?.status_id);
  const currentSprintId =
    task?.sprint_id !== undefined ? task.sprint_id : selectedTask?.sprint_id;
  const currentSprint = sprintsList.find((s) => s.id === currentSprintId);
  const selectableSprints = sprintsList.filter((s) => s.status !== 'completed');

  const handleSprintSelect = async (sprintId: string | null) => {
    if (!selectedTask?.id) return;
    try {
      await moveTaskToSprint({ taskId: selectedTask.id, sprintId });
      updateTaskSprint?.(selectedTask.id, sprintId);
      await reloadProjectTasks();
    } catch {
      toast({
        title: 'Failed to update sprint',
        variant: 'destructive',
      });
    }
  };

  const currentIssueType: IssueType =
    task?.issue_type || selectedTask?.issue_type || 'task';
  const currentParentId =
    task?.parent_task_id !== undefined
      ? task.parent_task_id
      : selectedTask?.parent_task_id;
  const epicOptions = (projectTasks || []).filter(
    (t) => t.id !== selectedTask?.id && t.issue_type === 'epic'
  );
  const currentParentEpic = (projectTasks || []).find(
    (t) => t.id === currentParentId
  );

  const handleIssueTypeSelect = async (issueType: IssueType) => {
    if (!selectedTask?.id) return;
    try {
      await updateIssueType(issueType);
      updateTaskIssueType?.(selectedTask.id, issueType);
      await reloadProjectTasks();
    } catch {
      toast({
        title: 'Failed to update issue type',
        variant: 'destructive',
      });
    }
  };

  const handleParentSelect = async (parentTaskId: string | null) => {
    if (!selectedTask?.id) return;
    try {
      await updateParentTask(parentTaskId);
      updateTaskParent?.(selectedTask.id, parentTaskId);
      await reloadProjectTasks();
    } catch {
      toast({
        title: 'Failed to update parent epic',
        variant: 'destructive',
      });
    }
  };

  const queryClient = useQueryClient();
  const { modulesList, featuresList } = useModulesQueries(projectId);
  const [apiOrDb, setApiOrDb] = useState('');
  const [isUpdatingPmsMeta, setIsUpdatingPmsMeta] = useState(false);

  useEffect(() => {
    setApiOrDb(task?.api_or_db || '');
  }, [task?.api_or_db]);

  const handlePmsFieldUpdate = async (
    updates: Partial<
      Pick<ITask, 'actual_start_date' | 'actual_end_date' | 'api_or_db' | 'module_id' | 'feature_id'>
    >
  ) => {
    if (!selectedTask?.id) return;
    try {
      setIsUpdatingPmsMeta(true);
      await tasksUtils.details.update(selectedTask.id, updates);
      queryClient.invalidateQueries({ queryKey: ['task', selectedTask.id] });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to update field',
        description: isMissingSchemaError(err)
          ? 'Run supabase_pms_features_migration.sql in Supabase first.'
          : undefined,
      });
    } finally {
      setIsUpdatingPmsMeta(false);
    }
  };

  const startDate = task?.startDate ? new Date(task.startDate) : undefined;
  const endDate = task?.endDate ? new Date(task.endDate) : undefined;
  const actualStartDate = task?.actual_start_date
    ? new Date(task.actual_start_date)
    : undefined;
  const actualEndDate = task?.actual_end_date
    ? new Date(task.actual_end_date)
    : undefined;
  const overdue = isTaskOverdue(task?.endDate, currentStatus?.label);
  const currentFeature = featuresList.find((f) => f.id === task?.feature_id);
  const currentModule = modulesList.find(
    (m) => m.id === (task?.module_id || currentFeature?.module_id)
  );

  const sortedPriorities = [...(priorities || [])].sort(
    (a, b) => a.order - b.order
  );
  const sortedSizes = [...(sizes || [])].sort((a, b) => a.order - b.order);

  return (
    <>
      <div className="py-4">
        <span className="text-gray-500 text-xs">Project</span>
        <p className="text-xs py-1">{projectName}</p>
      </div>

      <div className="flex gap-3 items-center flex-wrap text-gray-500">
        <span className="text-xs mr-4">Status</span>
        <Badge
          variant="secondary"
          className="text-[11px] bg-blue-100 text-blue-700 border-blue-300 dark:text-blue-300 dark:bg-blue-950 border dark:border-blue-800"
        >
          {currentStatus?.label || 'None'}
        </Badge>
        {overdue && (
          <Badge
            variant="destructive"
            className="text-[10px] px-1.5 py-0 gap-1"
            title="Past tentative end date"
          >
            <Flag className="w-2.5 h-2.5" />
            Overdue
          </Badge>
        )}
      </div>

      <div className="flex justify-between items-center text-gray-500 pt-3 pb-1">
        <span className="text-xs flex items-center gap-1.5">
          Type
          {isUpdatingIssueType && <Loader2 className="w-3 h-3 animate-spin" />}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger className="text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 px-2 py-0.5 rounded transition-colors">
            <IssueTypeIcon type={currentIssueType} showLabel />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="mr-4">
            <DropdownMenuLabel className="text-xs">
              Issue Type
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {(['epic', 'story', 'task', 'bug'] as IssueType[]).map((t) => (
              <DropdownMenuItem
                key={t}
                onClick={() => handleIssueTypeSelect(t)}
              >
                <IssueTypeIcon type={t} showLabel />
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {currentIssueType !== 'epic' && (
        <div className="flex justify-between items-center text-gray-500 pt-2 pb-1">
          <span className="text-xs flex items-center gap-1.5">
            Parent Epic
            {isUpdatingParentTask && <Loader2 className="w-3 h-3 animate-spin" />}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger className="text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 px-2 py-0.5 rounded transition-colors max-w-[140px] truncate">
              {currentParentEpic
                ? `${currentParentEpic.issue_key ? `${currentParentEpic.issue_key} ` : ''}${currentParentEpic.title}`
                : 'None'}
            </DropdownMenuTrigger>
            <DropdownMenuContent className="mr-4 max-w-[220px]">
              <DropdownMenuLabel className="text-xs">
                Parent Epic
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleParentSelect(null)}>
                <span className="text-xs">None</span>
              </DropdownMenuItem>
              {epicOptions.length === 0 ? (
                <div className="px-2 py-1.5 text-[11px] text-muted-foreground italic">
                  No Epics in project yet
                </div>
              ) : (
                epicOptions.map((epic) => (
                  <DropdownMenuItem
                    key={epic.id}
                    onClick={() => handleParentSelect(epic.id!)}
                    className="text-xs flex items-center gap-1.5"
                  >
                    <IssueTypeIcon type="epic" />
                    <span className="truncate">
                      {epic.issue_key ? `${epic.issue_key} ` : ''}
                      {epic.title}
                    </span>
                  </DropdownMenuItem>
                ))
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      <div className="flex justify-between items-center text-gray-500 pt-3 pb-1">
        <span className="text-xs flex items-center gap-1.5">
          Sprint
          {isMovingTaskToSprint && <Loader2 className="w-3 h-3 animate-spin" />}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger className="text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 px-2 py-0.5 rounded transition-colors max-w-[140px] truncate">
            {currentSprint ? currentSprint.name : 'Backlog'}
          </DropdownMenuTrigger>
          <DropdownMenuContent className="mr-4">
            <DropdownMenuLabel className="text-xs">
              Assign Sprint
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => handleSprintSelect(null)}>
              <div className="flex-grow text-xs">Backlog</div>
            </DropdownMenuItem>
            {selectableSprints.map((s) => (
              <DropdownMenuItem
                key={s.id}
                onClick={() => handleSprintSelect(s.id)}
              >
                <div className="flex-grow text-xs flex items-center justify-between gap-2">
                  <span>{s.name}</span>
                  {s.status === 'active' && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      Active
                    </span>
                  )}
                </div>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex justify-between text-gray-500 py-2">
        <span className="text-xs flex items-center gap-1.5">
          Priority
          {isUpdatingPriority && <Loader2 className="w-3 h-3 animate-spin" />}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger className="text-xs">
            {task?.priority ? (
              <CustomFieldTagRenderer
                color={task.priority.color}
                label={task.priority.label}
              />
            ) : (
              'None'
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent className="mr-4">
            <DropdownMenuLabel className="text-xs">
              Set Priority
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => handlePrioritySelect(null)}>
              <span className="w-3 h-3 mr-2" />
              <div className="flex-grow">None</div>
            </DropdownMenuItem>
            {sortedPriorities?.map((priority) => (
              <DropdownMenuItem
                key={priority.id}
                onClick={() => handlePrioritySelect(priority.id)}
              >
                <span
                  className="w-3 h-3 mr-2 border rounded-full"
                  style={{ borderColor: priority.color }}
                />
                <div className="flex-grow">{priority.label}</div>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex justify-between text-gray-500 py-2">
        <span className="text-xs flex items-center gap-1.5">
          Size
          {isUpdatingSize && <Loader2 className="w-3 h-3 animate-spin" />}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger className="text-xs">
            {task?.size ? (
              <CustomFieldTagRenderer
                color={task.size.color}
                label={task.size.label}
              />
            ) : (
              'None'
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent className="mr-4">
            <DropdownMenuLabel className="text-xs">Set Size</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => handleSizeSelect(null)}>
              <span className="w-3 h-3 mr-2" />
              <div className="flex-grow">None</div>
            </DropdownMenuItem>
            {sortedSizes?.map((size) => (
              <DropdownMenuItem
                key={size.id}
                onClick={() => handleSizeSelect(size.id)}
              >
                <span
                  className="w-3 h-3 mr-2 border rounded-full"
                  style={{ borderColor: size.color }}
                />
                <div className="flex-grow">{size.label}</div>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex justify-between text-gray-500 py-2">
        <span className="text-xs flex items-center gap-1.5">
          Tentative start
          {isUpdatingDates && <Loader2 className="w-3 h-3 animate-spin" />}
        </span>
        <DatePicker
          date={startDate}
          onSelect={(date) => handleDateChange('startDate', date)}
        />
      </div>

      <div className="flex justify-between text-gray-500 py-2">
        <span className="text-xs flex items-center gap-1.5">
          Tentative end
          {isUpdatingDates && <Loader2 className="w-3 h-3 animate-spin" />}
        </span>
        <DatePicker
          date={endDate}
          onSelect={(date) => handleDateChange('endDate', date)}
        />
      </div>

      <div className="flex justify-between text-gray-500 py-2">
        <span className="text-xs flex items-center gap-1.5">
          Actual start
          {isUpdatingPmsMeta && <Loader2 className="w-3 h-3 animate-spin" />}
        </span>
        <DatePicker
          date={actualStartDate}
          onSelect={(date) =>
            handlePmsFieldUpdate({
              actual_start_date: date ? date.toISOString() : null,
            })
          }
        />
      </div>

      <div className="flex justify-between text-gray-500 py-2">
        <span className="text-xs flex items-center gap-1.5">
          Actual end
          {isUpdatingPmsMeta && <Loader2 className="w-3 h-3 animate-spin" />}
        </span>
        <DatePicker
          date={actualEndDate}
          onSelect={(date) =>
            handlePmsFieldUpdate({
              actual_end_date: date ? date.toISOString() : null,
            })
          }
        />
      </div>

      {(modulesList.length > 0 || featuresList.length > 0) && (
        <div className="flex justify-between items-center text-gray-500 py-2 gap-2">
          <span className="text-xs shrink-0">Feature</span>
          <DropdownMenu>
            <DropdownMenuTrigger className="text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 px-2 py-0.5 rounded transition-colors max-w-[140px] truncate">
              {currentFeature
                ? `${currentModule ? `${currentModule.name} / ` : ''}${currentFeature.title}`
                : 'None'}
            </DropdownMenuTrigger>
            <DropdownMenuContent className="mr-4 max-w-[240px]">
              <DropdownMenuLabel className="text-xs">
                Link Module / Feature
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() =>
                  handlePmsFieldUpdate({ module_id: null, feature_id: null })
                }
              >
                <span className="text-xs">None</span>
              </DropdownMenuItem>
              {featuresList.map((feat) => {
                const mod = modulesList.find((m) => m.id === feat.module_id);
                return (
                  <DropdownMenuItem
                    key={feat.id}
                    onClick={() =>
                      handlePmsFieldUpdate({
                        module_id: feat.module_id,
                        feature_id: feat.id,
                      })
                    }
                    className="text-xs"
                  >
                    <span className="truncate">
                      {mod ? `${mod.name} / ` : ''}
                      {feat.title}
                    </span>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      <div className="space-y-1 pt-2 pb-4 text-gray-500">
        <span className="text-xs">API / DB Reference</span>
        <Input
          value={apiOrDb}
          onChange={(e) => setApiOrDb(e.target.value)}
          onBlur={() => {
            if ((task?.api_or_db || '') !== apiOrDb.trim()) {
              handlePmsFieldUpdate({ api_or_db: apiOrDb.trim() || null });
            }
          }}
          placeholder="e.g. POST /api/orders, orders table"
          className="h-7 text-xs bg-muted/40"
        />
      </div>
    </>
  );
};
