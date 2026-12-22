'use client';

import React, { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Calendar, Flag, Loader2, Trash2 } from 'lucide-react';
import { useProjectQueries } from '@/hooks/useProjectQueries';
import { useSprintQueries } from '@/hooks/useSprintQueries';
import { useCustomFieldsQueries } from '@/hooks/useCustomFieldsQueries';
import { useProjectAccess } from '@/hooks/useProjectAccess';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useProjectOwner } from '@/hooks/useProjectOwner';
import { prefetchTask } from '@/hooks/useTaskQueries';
import { ProjectAction } from '@/consts';
import { tasks as tasksUtils } from '@/utils/tasks';
import { sortTasks } from '@/utils/sort';
import { isTaskOverdue, shouldPromoteToBug } from '@/lib/pms-helpers';
import { PageLoader } from '@/components/PageLoader';
import { CustomFieldTagRenderer } from '@/components/CustomFieldTagRenderer';
import { IssueTypeIcon } from '@/components/IssueTypeIcon';
import { LabelBadge } from '@/components/LabelBadge';
import StackedAvatars from '@/components/StackedAvaters';
import { DeleteConfirmation } from '@/components/DeleteConfirmation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import {
  TaskDetailsProvider,
  useTaskDetails,
} from '../Board/TaskDetailsContext';
import { TaskDetailsDrawer } from '../Board/TaskDetailsDrawer';
import {
  defaultTaskFilters,
  filterProjectTasks,
  TaskFilterBar,
  TaskFilters,
} from '../components/TaskFilterBar';

interface TaskListViewProps {
  projectId: string;
  projectName: string;
  statuses: IStatus[];
}

interface ListRowProps {
  task: ITaskWithOptions;
  projectName: string;
  statuses: IStatus[];
  priorities: IPriority[];
  sprints: ISprint[];
  fieldsList: ITaskCustomField[];
  valueByFieldId: Map<string, string>;
  isSelected: boolean;
  canEdit: boolean;
  onToggleSelect: (taskId: string, checked: boolean) => void;
  onInlineUpdate: (
    taskId: string,
    updates: { status_id?: string; priority?: string | null; sprint_id?: string | null }
  ) => Promise<void>;
}

const ListRow = ({
  task,
  projectName,
  statuses,
  priorities,
  sprints,
  fieldsList,
  valueByFieldId,
  isSelected,
  canEdit,
  onToggleSelect,
  onInlineUpdate,
}: ListRowProps) => {
  const queryClient = useQueryClient();
  const { openDrawer } = useTaskDetails();
  const [isOpening, setIsOpening] = useState(false);

  const status = statuses.find((s) => s.id === task.status_id);
  const sprint = sprints.find((s) => s.id === task.sprint_id);
  const selectableSprints = sprints.filter((s) => s.status !== 'completed');
  const overdue = isTaskOverdue(task.endDate, status?.label);

  const handleOpen = async () => {
    if (!task.id || isOpening) return;
    try {
      setIsOpening(true);
      await prefetchTask(queryClient, task.id);
      openDrawer(task, projectName);
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <tr
      className={cn(
        'border-b last:border-b-0 border-border/60 hover:bg-slate-50/80 dark:hover:bg-slate-900/50 transition-colors text-xs',
        isSelected && 'bg-primary/5 dark:bg-primary/10'
      )}
    >
      <td className="px-3 py-2.5 w-10">
        {canEdit && task.id && (
          <Checkbox
            checked={isSelected}
            onCheckedChange={(checked) => onToggleSelect(task.id!, !!checked)}
          />
        )}
      </td>

      {/* Title & Labels */}
      <td className="px-3 py-2.5 min-w-[260px] max-w-[380px]">
        <div className="flex items-center gap-2 min-w-0">
          <IssueTypeIcon type={task.issue_type} />
          {task.issue_key && (
            <span className="font-mono text-[11px] text-muted-foreground shrink-0">
              {task.issue_key}
            </span>
          )}
          <button
            type="button"
            onClick={handleOpen}
            className="font-medium text-left truncate hover:underline hover:text-primary transition-colors flex items-center gap-1.5"
          >
            <span className="truncate">{task.title}</span>
            {isOpening && (
              <Loader2 className="w-3 h-3 animate-spin text-primary shrink-0" />
            )}
          </button>
          {overdue && (
            <span
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[9px] font-bold uppercase shrink-0"
              title="Overdue — past tentative end date"
            >
              <Flag className="w-2.5 h-2.5" />
              Overdue
            </span>
          )}
          <div className="hidden xl:flex items-center gap-1 shrink-0">
            {task.labels?.slice(0, 2).map((l) => (
              <LabelBadge key={l.id} color={l.color} labelText={l.label} />
            ))}
          </div>
        </div>
      </td>

      {/* Status */}
      <td className="px-3 py-2.5 whitespace-nowrap">
        {canEdit && task.id ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="focus:outline-none">
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold cursor-pointer hover:opacity-80"
                  style={{
                    borderColor: status?.color || undefined,
                    color: status?.color || undefined,
                  }}
                >
                  {status?.label || 'None'}
                </Badge>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {statuses.map((s) => (
                <DropdownMenuItem
                  key={s.id}
                  onClick={() => onInlineUpdate(task.id!, { status_id: s.id })}
                  className="text-xs flex items-center gap-2"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span>{s.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Badge variant="outline" className="text-[10px]">
            {status?.label || 'None'}
          </Badge>
        )}
      </td>

      {/* Priority */}
      <td className="px-3 py-2.5 whitespace-nowrap">
        {canEdit && task.id ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="focus:outline-none hover:opacity-80"
              >
                {task.priority ? (
                  <CustomFieldTagRenderer
                    color={task.priority.color}
                    label={task.priority.label}
                  />
                ) : (
                  <span className="text-muted-foreground/60">None</span>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem
                onClick={() => onInlineUpdate(task.id!, { priority: null })}
                className="text-xs"
              >
                None
              </DropdownMenuItem>
              {priorities.map((p) => (
                <DropdownMenuItem
                  key={p.id}
                  onClick={() => onInlineUpdate(task.id!, { priority: p.id })}
                  className="text-xs flex items-center gap-2"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  <span>{p.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : task.priority ? (
          <CustomFieldTagRenderer
            color={task.priority.color}
            label={task.priority.label}
          />
        ) : (
          <span className="text-muted-foreground/60">None</span>
        )}
      </td>

      {/* Assignees */}
      <td className="px-3 py-2.5 whitespace-nowrap">
        {task.assignees && task.assignees.length > 0 ? (
          <StackedAvatars users={task.assignees as Partial<IUser>[]} />
        ) : (
          <span className="text-muted-foreground/50">Unassigned</span>
        )}
      </td>

      {/* Sprint */}
      <td className="px-3 py-2.5 whitespace-nowrap">
        {canEdit && task.id ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="text-xs px-2 py-0.5 rounded hover:bg-muted transition-colors max-w-[130px] truncate"
              >
                {sprint ? sprint.name : 'Backlog'}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem
                onClick={() => onInlineUpdate(task.id!, { sprint_id: null })}
                className="text-xs"
              >
                Backlog
              </DropdownMenuItem>
              {selectableSprints.map((s) => (
                <DropdownMenuItem
                  key={s.id}
                  onClick={() => onInlineUpdate(task.id!, { sprint_id: s.id })}
                  className="text-xs"
                >
                  {s.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span>{sprint ? sprint.name : 'Backlog'}</span>
        )}
      </td>

      {/* Story Points */}
      <td className="px-3 py-2.5 whitespace-nowrap text-center">
        {task.story_points !== null && task.story_points !== undefined ? (
          <span className="inline-flex px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
            {task.story_points} SP
          </span>
        ) : (
          <span className="text-muted-foreground/50">—</span>
        )}
      </td>

      {/* Dates */}
      <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">
        {task.startDate || task.endDate ? (
          <span className="inline-flex items-center gap-1 text-[11px]">
            <Calendar className="w-3 h-3" />
            {task.startDate ? format(new Date(task.startDate), 'MMM d') : '?'}
            {' → '}
            {task.endDate ? format(new Date(task.endDate), 'MMM d') : '?'}
          </span>
        ) : (
          <span className="text-muted-foreground/50">—</span>
        )}
      </td>

      {/* Dynamic Custom Field Columns */}
      {fieldsList.map((field) => {
        const val = valueByFieldId.get(field.id);
        return (
          <td
            key={field.id}
            className="px-3 py-2.5 whitespace-nowrap max-w-[140px] truncate"
          >
            {val ? (
              <span className="text-foreground/90">{val}</span>
            ) : (
              <span className="text-muted-foreground/40">—</span>
            )}
          </td>
        );
      })}
    </tr>
  );
};

export const TaskListView = ({
  projectId,
  projectName,
  statuses,
}: TaskListViewProps) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useCurrentUser();
  const { owner } = useProjectOwner(projectId);
  const { can } = useProjectAccess({ projectId });
  const canEdit = can(ProjectAction.UPDATE_TASKS);
  const canDelete = can(ProjectAction.DELETE_TASKS);

  const {
    projectTasks,
    isLoadingTasks,
    members,
    priorities = [],
    labels = [],
    reloadProjectTasks,
  } = useProjectQueries(projectId);
  const { sprintsList, activeSprint } = useSprintQueries(projectId);

  const taskIds = useMemo(
    () => (projectTasks || []).map((t) => t.id!).filter(Boolean),
    [projectTasks]
  );
  const { fieldsList, projectValuesList } = useCustomFieldsQueries(
    projectId,
    undefined,
    taskIds
  );

  const [filters, setFilters] = useState<TaskFilters>(defaultTaskFilters);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkLoading, setIsBulkLoading] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  const allMembers = useMemo(() => {
    if (!members || !owner) return members || [];
    return members.some((m) => m.id === owner.id)
      ? members
      : [owner, ...members];
  }, [members, owner]);

  const valuesByTaskMap = useMemo(() => {
    const map = new Map<string, Map<string, string>>();
    for (const v of projectValuesList) {
      if (!v.value) continue;
      if (!map.has(v.task_id)) map.set(v.task_id, new Map());
      map.get(v.task_id)!.set(v.field_id, v.value);
    }
    return map;
  }, [projectValuesList]);

  const sortedTasks = useMemo(
    () => sortTasks([...(projectTasks || [])]),
    [projectTasks]
  );
  const filteredTasks = useMemo(
    () => filterProjectTasks(sortedTasks, filters, user?.id, statuses),
    [sortedTasks, filters, user?.id, statuses]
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

  const handleInlineUpdate = async (
    taskId: string,
    updates: { status_id?: string; priority?: string | null; sprint_id?: string | null }
  ) => {
    try {
      await tasksUtils.board.bulkUpdate([taskId], updates);
      if (updates.status_id) {
        const targetStatus = statuses.find((s) => s.id === updates.status_id);
        const currentTask = sortedTasks.find((t) => t.id === taskId);
        if (
          currentTask &&
          currentTask.issue_type !== 'bug' &&
          shouldPromoteToBug(targetStatus?.label)
        ) {
          await tasksUtils.details.update(taskId, { issue_type: 'bug' });
          toast({
            title: 'Auto-promoted to Bug',
            description: `Moved to "${targetStatus?.label}" — issue type updated to Bug.`,
          });
        }
      }
      await reloadProjectTasks();
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update issue.',
      });
    }
  };

  const handleToggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(
        new Set(filteredTasks.map((t) => t.id!).filter(Boolean))
      );
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleToggleSelect = (taskId: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(taskId);
      else next.delete(taskId);
      return next;
    });
  };

  const handleBulkUpdate = async (updates: {
    status_id?: string;
    priority?: string | null;
    sprint_id?: string | null;
  }) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    try {
      setIsBulkLoading(true);
      await tasksUtils.board.bulkUpdate(ids, updates);
      await reloadProjectTasks();
      setSelectedIds(new Set());
      toast({
        title: 'Issues updated',
        description: `Updated ${ids.length} issue(s).`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to apply bulk update.',
      });
    } finally {
      setIsBulkLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    try {
      setIsBulkLoading(true);
      await tasksUtils.board.bulkDelete(ids);
      await reloadProjectTasks();
      setSelectedIds(new Set());
      toast({
        title: 'Issues deleted',
        description: `Deleted ${ids.length} issue(s).`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to delete selected issues.',
      });
    } finally {
      setIsBulkLoading(false);
    }
  };

  if (isLoadingTasks && !projectTasks) {
    return <PageLoader label="Loading issue list..." />;
  }

  const allSelected =
    filteredTasks.length > 0 &&
    filteredTasks.every((t) => t.id && selectedIds.has(t.id));

  return (
    <TaskDetailsProvider onTaskUpdate={handleTaskUpdate}>
      <div className="py-4 px-2 sm:px-4 space-y-3">
        <TaskFilterBar
          filters={filters}
          onChange={setFilters}
          members={allMembers}
          priorities={priorities}
          labels={labels}
          showIssueTypeFilter
          totalCount={sortedTasks.length}
          filteredCount={filteredTasks.length}
        />

        {/* Bulk Actions Bar */}
        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-lg border border-primary/30 bg-primary/5 dark:bg-primary/10">
            <div className="flex items-center gap-2 text-xs font-semibold">
              {isBulkLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{selectedIds.size} selected</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isBulkLoading}
                    className="h-7 text-xs"
                  >
                    Set Status
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuLabel className="text-[10px] uppercase text-muted-foreground">
                    Move to Status
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {statuses.map((s) => (
                    <DropdownMenuItem
                      key={s.id}
                      onClick={() => handleBulkUpdate({ status_id: s.id })}
                      className="text-xs"
                    >
                      {s.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isBulkLoading}
                    className="h-7 text-xs"
                  >
                    Set Priority
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem
                    onClick={() => handleBulkUpdate({ priority: null })}
                    className="text-xs"
                  >
                    None
                  </DropdownMenuItem>
                  {priorities.map((p) => (
                    <DropdownMenuItem
                      key={p.id}
                      onClick={() => handleBulkUpdate({ priority: p.id })}
                      className="text-xs"
                    >
                      {p.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isBulkLoading}
                    className="h-7 text-xs"
                  >
                    Move to Sprint
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem
                    onClick={() => handleBulkUpdate({ sprint_id: null })}
                    className="text-xs"
                  >
                    Backlog
                  </DropdownMenuItem>
                  {sprintsList
                    .filter((s) => s.status !== 'completed')
                    .map((s) => (
                      <DropdownMenuItem
                        key={s.id}
                        onClick={() => handleBulkUpdate({ sprint_id: s.id })}
                        className="text-xs"
                      >
                        {s.name}
                        {activeSprint?.id === s.id ? ' (Active)' : ''}
                      </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {canDelete && (
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={isBulkLoading}
                  onClick={() => setIsDeleteConfirmOpen(true)}
                  className="h-7 text-xs gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Delete
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Table */}
        <div className="rounded-xl border bg-white dark:bg-gray-950 overflow-x-auto shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-3 py-2.5 w-10">
                  {canEdit && (
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={(c) => handleToggleSelectAll(!!c)}
                    />
                  )}
                </th>
                <th className="px-3 py-2.5">Issue</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Priority</th>
                <th className="px-3 py-2.5">Assignees</th>
                <th className="px-3 py-2.5">Sprint</th>
                <th className="px-3 py-2.5 text-center">Estimate</th>
                <th className="px-3 py-2.5">Dates</th>
                {fieldsList.map((field) => (
                  <th key={field.id} className="px-3 py-2.5 whitespace-nowrap">
                    {field.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredTasks.length === 0 ? (
                <tr>
                  <td
                    colSpan={8 + fieldsList.length}
                    className="py-12 text-center text-xs text-muted-foreground italic"
                  >
                    No issues match the current filters.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task) => (
                  <ListRow
                    key={task.id}
                    task={task}
                    projectName={projectName}
                    statuses={statuses}
                    priorities={priorities}
                    sprints={sprintsList}
                    fieldsList={fieldsList}
                    valueByFieldId={
                      valuesByTaskMap.get(task.id || '') || new Map()
                    }
                    isSelected={!!task.id && selectedIds.has(task.id)}
                    canEdit={canEdit}
                    onToggleSelect={handleToggleSelect}
                    onInlineUpdate={handleInlineUpdate}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        <TaskDetailsDrawer />

        <DeleteConfirmation
          isOpen={isDeleteConfirmOpen}
          onClose={() => setIsDeleteConfirmOpen(false)}
          itemName={`${selectedIds.size} selected issue(s)`}
          title={`Delete ${selectedIds.size} issue(s)?`}
          description={`This action cannot be undone. This will permanently delete ${selectedIds.size} selected issue(s).`}
          isDeleting={isBulkLoading}
          onConfirm={handleBulkDelete}
        />
      </div>
    </TaskDetailsProvider>
  );
};
