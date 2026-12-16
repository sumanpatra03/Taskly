'use client';

import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft, GripVertical } from 'lucide-react';
import { prefetchTask } from '@/hooks/useTaskQueries';
import { useTaskDetails } from '../Board/TaskDetailsContext';
import { CustomFieldTagRenderer } from '@/components/CustomFieldTagRenderer';
import { IssueTypeIcon } from '@/components/IssueTypeIcon';
import { LabelBadge } from '@/components/LabelBadge';
import StackedAvatars from '@/components/StackedAvaters';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

interface BacklogTaskRowProps {
  task: ITaskWithOptions;
  projectName: string;
  statuses: IStatus[];
  sprints: ISprint[];
  canEdit: boolean;
  isDragOverlay?: boolean;
  onMoveToSprint?: (taskId: string, targetSprintId: string | null) => Promise<void>;
}

export const BacklogTaskRow = ({
  task,
  projectName,
  statuses,
  sprints,
  canEdit,
  isDragOverlay = false,
  onMoveToSprint,
}: BacklogTaskRowProps) => {
  const queryClient = useQueryClient();
  const { openDrawer } = useTaskDetails();

  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `backlog-task-${task.id}`,
      disabled: !canEdit || isDragOverlay,
      data: {
        type: 'backlog-task',
        task,
      },
    });

  const style = transform
    ? {
        transform: CSS.Translate.toString(transform),
      }
    : undefined;

  const status = statuses.find((s) => s.id === task.status_id);
  const availableSprints = sprints.filter((s) => s.status !== 'completed');

  const handleOpenTask = async () => {
    if (!task.id || isDragOverlay) return;
    await prefetchTask(queryClient, task.id);
    openDrawer(task, projectName);
  };

  return (
    <div
      ref={isDragOverlay ? undefined : setNodeRef}
      style={style}
      className={cn(
        'group flex items-center justify-between gap-3 px-3 py-2.5 bg-white dark:bg-gray-950 hover:bg-slate-50/80 dark:hover:bg-slate-900/60 transition-colors border-b last:border-b-0 border-border/60',
        isDragging && 'opacity-40',
        isDragOverlay && 'rounded-md border shadow-lg bg-white dark:bg-gray-900'
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        {canEdit && (
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="text-muted-foreground/50 hover:text-muted-foreground cursor-grab active:cursor-grabbing shrink-0 touch-none"
            title="Drag to move between sprints and backlog"
          >
            <GripVertical className="w-4 h-4" />
          </button>
        )}

        {status && (
          <Badge
            variant="outline"
            className="text-[10px] font-semibold px-2 py-0.5 shrink-0 border"
            style={{
              borderColor: status.color || undefined,
              color: status.color || undefined,
            }}
          >
            {status.label}
          </Badge>
        )}

        <IssueTypeIcon type={task.issue_type} />

        {task.issue_key && (
          <span className="font-mono text-[11px] text-muted-foreground shrink-0">
            {task.issue_key}
          </span>
        )}

        <button
          type="button"
          onClick={handleOpenTask}
          className="text-xs sm:text-sm font-medium text-left truncate hover:underline hover:text-primary transition-colors"
        >
          {task.title}
        </button>

        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          {task.priority && (
            <CustomFieldTagRenderer
              color={task.priority.color}
              label={task.priority.label}
            />
          )}
          {task.labels?.slice(0, 2).map((label) => (
            <LabelBadge
              key={label.id}
              color={label.color}
              labelText={label.label}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {task.story_points !== undefined && task.story_points !== null && (
          <span
            className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
            title="Story Points"
          >
            {task.story_points} SP
          </span>
        )}

        <StackedAvatars users={(task.assignees as Partial<IUser>[]) || []} />

        {canEdit && onMoveToSprint && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="opacity-70 group-hover:opacity-100 p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-all"
                title="Move to sprint or backlog"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Move issue to
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {task.sprint_id && (
                <DropdownMenuItem
                  onClick={() => task.id && onMoveToSprint(task.id, null)}
                  className="text-xs"
                >
                  Backlog
                </DropdownMenuItem>
              )}
              {availableSprints
                .filter((s) => s.id !== task.sprint_id)
                .map((s) => (
                  <DropdownMenuItem
                    key={s.id}
                    onClick={() => task.id && onMoveToSprint(task.id, s.id)}
                    className="text-xs flex items-center justify-between"
                  >
                    <span className="truncate">{s.name}</span>
                    {s.status === 'active' && (
                      <Badge
                        variant="secondary"
                        className="ml-2 text-[9px] px-1.5 py-0 bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                      >
                        Active
                      </Badge>
                    )}
                  </DropdownMenuItem>
                ))}
              {!task.sprint_id && availableSprints.length === 0 && (
                <div className="px-2 py-1.5 text-[11px] text-muted-foreground italic">
                  Create a sprint first
                </div>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
};
