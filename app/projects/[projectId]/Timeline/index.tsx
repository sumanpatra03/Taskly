'use client';

import React, { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  addDays,
  differenceInCalendarDays,
  format,
  isToday,
  startOfDay,
  subDays,
} from 'date-fns';
import { CalendarPlus, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useProjectQueries } from '@/hooks/useProjectQueries';
import { useProjectAccess } from '@/hooks/useProjectAccess';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useProjectOwner } from '@/hooks/useProjectOwner';
import { prefetchTask } from '@/hooks/useTaskQueries';
import { ProjectAction } from '@/consts';
import { tasks as tasksUtils } from '@/utils/tasks';
import { sortTasks } from '@/utils/sort';
import { PageLoader } from '@/components/PageLoader';
import { IssueTypeIcon } from '@/components/IssueTypeIcon';
import { Button } from '@/components/ui/button';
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

interface TimelineViewProps {
  projectId: string;
  projectName: string;
  statuses: IStatus[];
}

const DAY_WIDTH = 36;

interface TimelineRowProps {
  task: ITaskWithOptions;
  projectName: string;
  status?: IStatus;
  windowStart: Date;
  totalDays: number;
  canEdit: boolean;
  onQuickSchedule: (taskId: string) => Promise<void>;
}

const TimelineRow = ({
  task,
  projectName,
  status,
  windowStart,
  totalDays,
  canEdit,
  onQuickSchedule,
}: TimelineRowProps) => {
  const queryClient = useQueryClient();
  const { openDrawer } = useTaskDetails();
  const [isOpening, setIsOpening] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);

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

  const handleSchedule = async () => {
    if (!task.id || isScheduling) return;
    try {
      setIsScheduling(true);
      await onQuickSchedule(task.id);
    } finally {
      setIsScheduling(false);
    }
  };

  const hasDates = !!(task.startDate || task.endDate);
  const rawStart = task.startDate
    ? startOfDay(new Date(task.startDate))
    : task.endDate
      ? startOfDay(new Date(task.endDate))
      : null;
  const rawEnd = task.endDate
    ? startOfDay(new Date(task.endDate))
    : rawStart
      ? addDays(rawStart, 2)
      : null;

  let barLeft = 0;
  let barWidth = 0;
  let isVisibleInWindow = false;

  if (rawStart && rawEnd) {
    const startOffset = differenceInCalendarDays(rawStart, windowStart);
    const endOffset = differenceInCalendarDays(rawEnd, windowStart);
    const clampedStart = Math.max(0, startOffset);
    const clampedEnd = Math.min(totalDays - 1, Math.max(startOffset, endOffset));

    if (endOffset >= 0 && startOffset < totalDays) {
      isVisibleInWindow = true;
      barLeft = clampedStart * DAY_WIDTH;
      barWidth = Math.max(DAY_WIDTH, (clampedEnd - clampedStart + 1) * DAY_WIDTH);
    }
  }

  const barColor = status?.color || '#3b82f6';

  return (
    <div className="flex border-b last:border-b-0 border-border/60 hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors">
      {/* Left Sticky Issue Cell */}
      <div className="w-[240px] sm:w-[280px] shrink-0 px-3 py-2.5 border-r border-border/60 flex items-center gap-2 bg-white dark:bg-gray-950 sticky left-0 z-10">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: barColor }}
          title={status?.label}
        />
        <IssueTypeIcon type={task.issue_type} />
        {task.issue_key && (
          <span className="font-mono text-[10px] text-muted-foreground shrink-0">
            {task.issue_key}
          </span>
        )}
        <button
          type="button"
          onClick={handleOpen}
          className="text-xs font-medium truncate text-left hover:underline hover:text-primary flex-1 flex items-center gap-1"
        >
          <span className="truncate">{task.title}</span>
          {isOpening && (
            <Loader2 className="w-3 h-3 animate-spin text-primary shrink-0" />
          )}
        </button>
      </div>

      {/* Right Timeline Canvas */}
      <div
        className="relative flex-1 h-10 flex items-center"
        style={{ minWidth: `${totalDays * DAY_WIDTH}px` }}
      >
        {hasDates ? (
          isVisibleInWindow ? (
            <button
              type="button"
              onClick={handleOpen}
              style={{
                left: `${barLeft}px`,
                width: `${barWidth}px`,
                backgroundColor: `${barColor}22`,
                borderColor: barColor,
              }}
              title={`${task.title} (${rawStart ? format(rawStart, 'MMM d') : ''} - ${rawEnd ? format(rawEnd, 'MMM d') : ''})`}
              className="absolute h-6 rounded-md border text-[11px] font-medium px-2 truncate text-left hover:brightness-95 transition-all flex items-center gap-1.5"
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: barColor }}
              />
              <span className="truncate text-foreground">{task.title}</span>
            </button>
          ) : (
            <span className="px-3 text-[10px] text-muted-foreground/60 italic">
              Scheduled outside current range (
              {rawStart ? format(rawStart, 'MMM d') : ''} –{' '}
              {rawEnd ? format(rawEnd, 'MMM d') : ''})
            </span>
          )
        ) : (
          canEdit && (
            <button
              type="button"
              onClick={handleSchedule}
              disabled={isScheduling}
              className="mx-3 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary transition-colors"
            >
              {isScheduling ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <CalendarPlus className="w-3 h-3" />
              )}
              <span>{isScheduling ? 'Scheduling...' : 'Schedule (7d)'}</span>
            </button>
          )
        )}
      </div>
    </div>
  );
};

export const TimelineView = ({
  projectId,
  projectName,
  statuses,
}: TimelineViewProps) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useCurrentUser();
  const { owner } = useProjectOwner(projectId);
  const { can } = useProjectAccess({ projectId });
  const canEdit = can(ProjectAction.UPDATE_TASKS);

  const {
    projectTasks,
    isLoadingTasks,
    members,
    priorities = [],
    labels = [],
    reloadProjectTasks,
  } = useProjectQueries(projectId);

  const [filters, setFilters] = useState<TaskFilters>(defaultTaskFilters);
  const [windowStart, setWindowStart] = useState<Date>(() =>
    subDays(startOfDay(new Date()), 4)
  );
  const [totalDays, setTotalDays] = useState<number>(28);

  const allMembers = useMemo(() => {
    if (!members || !owner) return members || [];
    return members.some((m) => m.id === owner.id)
      ? members
      : [owner, ...members];
  }, [members, owner]);

  const sortedTasks = useMemo(
    () => sortTasks([...(projectTasks || [])]),
    [projectTasks]
  );
  const filteredTasks = useMemo(
    () => filterProjectTasks(sortedTasks, filters, user?.id),
    [sortedTasks, filters, user?.id]
  );

  const days = useMemo(
    () => Array.from({ length: totalDays }, (_, i) => addDays(windowStart, i)),
    [windowStart, totalDays]
  );

  const todayOffset = differenceInCalendarDays(
    startOfDay(new Date()),
    windowStart
  );
  const showTodayMarker = todayOffset >= 0 && todayOffset < totalDays;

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

  const handleQuickSchedule = async (taskId: string) => {
    const start = startOfDay(new Date());
    const end = addDays(start, 6);
    try {
      await tasksUtils.details.updateDates(taskId, {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      });
      await reloadProjectTasks();
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      toast({
        title: 'Task scheduled',
        description: `${format(start, 'MMM d')} – ${format(end, 'MMM d')}`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to schedule task dates.',
      });
    }
  };

  if (isLoadingTasks && !projectTasks) {
    return <PageLoader label="Loading timeline roadmap..." />;
  }

  return (
    <TaskDetailsProvider onTaskUpdate={handleTaskUpdate}>
      <div className="py-4 px-2 sm:px-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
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

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center border rounded-md bg-white dark:bg-gray-950 p-0.5 text-[11px]">
              {[14, 28, 42].map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setTotalDays(range)}
                  className={cn(
                    'px-2 py-1 rounded transition-colors',
                    totalDays === range
                      ? 'bg-primary text-primary-foreground font-medium'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {range / 7}w
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setWindowStart((d) => subDays(d, 7))}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() =>
                  setWindowStart(subDays(startOfDay(new Date()), 4))
                }
              >
                Today
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setWindowStart((d) => addDays(d, 7))}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Gantt Grid */}
        <div className="rounded-xl border bg-white dark:bg-gray-950 overflow-x-auto shadow-sm relative">
          <div className="min-w-max relative">
            {/* Calendar Header */}
            <div className="flex border-b bg-slate-50/90 dark:bg-slate-900/70">
              <div className="w-[240px] sm:w-[280px] shrink-0 px-3 py-2.5 border-r border-border/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sticky left-0 bg-slate-50 dark:bg-slate-900 z-20">
                Issues ({filteredTasks.length})
              </div>

              <div className="flex">
                {days.map((day) => {
                  const today = isToday(day);
                  const isFirstOfMonth = day.getDate() === 1;
                  return (
                    <div
                      key={day.toISOString()}
                      style={{ width: `${DAY_WIDTH}px` }}
                      className={cn(
                        'shrink-0 border-r last:border-r-0 border-border/40 py-1.5 text-center text-[10px]',
                        today
                          ? 'bg-primary/10 text-primary font-bold'
                          : 'text-muted-foreground'
                      )}
                    >
                      <div className="text-[9px] uppercase opacity-75">
                        {isFirstOfMonth
                          ? format(day, 'MMM')
                          : format(day, 'EEE').slice(0, 1)}
                      </div>
                      <div>{format(day, 'd')}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Today Vertical Marker */}
            {showTodayMarker && (
              <div
                className="absolute top-10 bottom-0 w-0.5 bg-primary/60 pointer-events-none z-10"
                style={{
                  left: `calc(280px + ${todayOffset * DAY_WIDTH + DAY_WIDTH / 2}px)`,
                }}
              />
            )}

            {/* Rows */}
            {filteredTasks.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground italic">
                No issues match the current filters.
              </div>
            ) : (
              filteredTasks.map((task) => (
                <TimelineRow
                  key={task.id}
                  task={task}
                  projectName={projectName}
                  status={statuses.find((s) => s.id === task.status_id)}
                  windowStart={windowStart}
                  totalDays={totalDays}
                  canEdit={canEdit}
                  onQuickSchedule={handleQuickSchedule}
                />
              ))
            )}
          </div>
        </div>

        <TaskDetailsDrawer />
      </div>
    </TaskDetailsProvider>
  );
};
