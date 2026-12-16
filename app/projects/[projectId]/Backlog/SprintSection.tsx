'use client';

import React, { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Ellipsis,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { formatSprintDateRange, getSprintStats } from '@/lib/sprint-helpers';
import { BacklogTaskRow } from './BacklogTaskRow';
import { secondaryBtnStyles, successBtnStyles } from '@/app/commonStyles';

interface SprintSectionProps {
  droppableId: string;
  title: string;
  sprint?: ISprint;
  isBacklog?: boolean;
  tasks: ITaskWithOptions[];
  allSprints: ISprint[];
  statuses: IStatus[];
  projectName: string;
  canEdit: boolean;
  hasAnotherActiveSprint?: boolean;
  defaultExpanded?: boolean;
  onStartSprint?: (sprint: ISprint) => void;
  onCompleteSprint?: (sprint: ISprint) => void;
  onEditSprint?: (sprint: ISprint) => void;
  onDeleteSprint?: (sprint: ISprint) => void;
  onMoveTaskToSprint?: (taskId: string, sprintId: string | null) => Promise<void>;
  onCreateTask?: (title: string, sprintId: string | null) => Promise<void>;
}

export const SprintSection = ({
  droppableId,
  title,
  sprint,
  isBacklog = false,
  tasks,
  allSprints,
  statuses,
  projectName,
  canEdit,
  hasAnotherActiveSprint = false,
  defaultExpanded = true,
  onStartSprint,
  onCompleteSprint,
  onEditSprint,
  onDeleteSprint,
  onMoveTaskToSprint,
  onCreateTask,
}: SprintSectionProps) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [showCreateInput, setShowCreateInput] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const { setNodeRef, isOver } = useDroppable({
    id: droppableId,
    data: {
      type: 'sprint-container',
      sprintId: sprint?.id ?? null,
    },
  });

  const stats = getSprintStats(tasks, statuses);
  const dateRange = sprint
    ? formatSprintDateRange(sprint.start_date, sprint.end_date)
    : null;

  const handleCreate = async () => {
    const trimmed = newTitle.trim();
    if (!trimmed || !onCreateTask || isCreating) return;
    try {
      setIsCreating(true);
      await onCreateTask(trimmed, sprint?.id ?? null);
      setNewTitle('');
      setShowCreateInput(false);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'rounded-xl border bg-slate-50/70 dark:bg-slate-900/40 transition-colors overflow-hidden',
        sprint?.status === 'active'
          ? 'border-emerald-300/70 dark:border-emerald-800/60'
          : 'border-border/80',
        isOver && 'ring-2 ring-primary/60 bg-primary/5 dark:bg-primary/10'
      )}
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-100/70 dark:bg-slate-900/70 border-b border-border/60">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </button>

          <h3 className="text-sm font-bold truncate">{title}</h3>

          {sprint?.status === 'active' && (
            <Badge className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/15">
              Active
            </Badge>
          )}
          {sprint?.status === 'planned' && (
            <Badge
              variant="secondary"
              className="text-[10px] font-semibold uppercase tracking-wider"
            >
              Planned
            </Badge>
          )}
          {sprint?.status === 'completed' && (
            <Badge
              variant="outline"
              className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Completed
            </Badge>
          )}

          {dateRange && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <Calendar className="w-3 h-3" />
              {dateRange}
            </span>
          )}

          <span className="text-xs text-muted-foreground">
            ({stats.totalCount} {stats.totalCount === 1 ? 'issue' : 'issues'})
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Story Points Pills */}
          <div className="flex items-center gap-1.5 text-[10px] font-bold">
            <span
              className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              title="Completed Story Points"
            >
              {stats.completedPoints} done
            </span>
            <span
              className="px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              title="Total Story Points"
            >
              {stats.totalPoints} SP total
            </span>
          </div>

          {canEdit && sprint?.status === 'planned' && onStartSprint && (
            <Button
              size="sm"
              variant="outline"
              disabled={hasAnotherActiveSprint || stats.totalCount === 0}
              onClick={() => onStartSprint(sprint)}
              title={
                hasAnotherActiveSprint
                  ? 'Complete the current active sprint first'
                  : stats.totalCount === 0
                    ? 'Add at least one issue before starting'
                    : 'Start this sprint'
              }
              className="h-7 px-2.5 text-xs gap-1"
            >
              <Play className="w-3 h-3" />
              Start Sprint
            </Button>
          )}

          {canEdit && sprint?.status === 'active' && onCompleteSprint && (
            <Button
              size="sm"
              onClick={() => onCompleteSprint(sprint)}
              className={cn(secondaryBtnStyles, 'h-7 px-2.5 text-xs gap-1')}
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
              Complete Sprint
            </Button>
          )}

          {canEdit && sprint && sprint.status !== 'completed' && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7">
                  <Ellipsis className="w-4 h-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-36">
                {onEditSprint && (
                  <DropdownMenuItem
                    onClick={() => onEditSprint(sprint)}
                    className="text-xs"
                  >
                    <Pencil className="w-3.5 h-3.5 mr-2" />
                    Edit Sprint
                  </DropdownMenuItem>
                )}
                {onDeleteSprint && (
                  <DropdownMenuItem
                    onClick={() => onDeleteSprint(sprint)}
                    className="text-xs text-red-500 focus:text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-2" />
                    Delete Sprint
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {sprint?.goal && isExpanded && (
        <div className="px-4 py-1.5 text-xs text-muted-foreground bg-muted/20 border-b border-border/50">
          <span className="font-semibold text-foreground/80">Goal:</span>{' '}
          {sprint.goal}
        </div>
      )}

      {/* Task List */}
      {isExpanded && (
        <div>
          {tasks.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground italic border-b border-border/50">
              {isBacklog
                ? 'Your backlog is empty. Create an issue below or move tasks out of a sprint.'
                : 'Plan this sprint by dragging issues here or creating an issue below.'}
            </div>
          ) : (
            <div>
              {tasks.map((task) => (
                <BacklogTaskRow
                  key={task.id}
                  task={task}
                  projectName={projectName}
                  statuses={statuses}
                  sprints={allSprints}
                  canEdit={canEdit && sprint?.status !== 'completed'}
                  onMoveToSprint={onMoveTaskToSprint}
                />
              ))}
            </div>
          )}

          {/* Inline Create Issue */}
          {canEdit && sprint?.status !== 'completed' && onCreateTask && (
            <div className="p-2 bg-white/50 dark:bg-gray-950/50">
              {showCreateInput ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCreate();
                      } else if (e.key === 'Escape') {
                        setShowCreateInput(false);
                        setNewTitle('');
                      }
                    }}
                    placeholder="What needs to be done?"
                    autoFocus
                    disabled={isCreating}
                    className="h-8 text-xs"
                  />
                  <Button
                    size="sm"
                    onClick={handleCreate}
                    disabled={!newTitle.trim() || isCreating}
                    className={cn(successBtnStyles, 'h-8 px-3 text-xs')}
                  >
                    {isCreating ? 'Adding...' : 'Create'}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      setShowCreateInput(false);
                      setNewTitle('');
                    }}
                    disabled={isCreating}
                    className="h-8 w-8"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCreateInput(true)}
                  className="w-full justify-start h-7 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Plus className="w-3.5 h-3.5 mr-1.5" />
                  Create issue
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
