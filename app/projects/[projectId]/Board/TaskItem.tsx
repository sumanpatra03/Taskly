'use client';
import { CustomFieldTagRenderer } from '@/components/CustomFieldTagRenderer';
import { LabelBadge } from '@/components/LabelBadge';
import StackedAvatars from '@/components/StackedAvaters';
import { prefetchTask } from '@/hooks/useTaskQueries';
import { IssueTypeIcon } from '@/components/IssueTypeIcon';
import { UniqueIdentifier } from '@dnd-kit/core';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useQueryClient } from '@tanstack/react-query';
import { useTaskDetails } from './TaskDetailsContext';
import { useState } from 'react';
import { AlertOctagon, Flag, Loader2 } from 'lucide-react';

interface Props {
  item: ITaskWithOptions;
  projectName: string;
  index: number;
  isBlocked?: boolean;
  isOverdue?: boolean;
}

export const TaskItem = ({
  item,
  projectName,
  index,
  isBlocked = false,
  isOverdue = false,
}: Props) => {
  const queryClient = useQueryClient();
  const { openDrawer } = useTaskDetails();
  const [isOpening, setIsOpening] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id as UniqueIdentifier,
    data: {
      type: 'task',
      task: item,
      position: index,
    },
  });
  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  const handleClick = async () => {
    if (isOpening || !item.id) return;
    try {
      setIsOpening(true);
      await prefetchTask(queryClient, item.id);
      openDrawer(item, projectName);
    } finally {
      setIsOpening(false);
    }
  };

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="w-[95%] min-h-[80px] bg-gray-200 dark:bg-gray-800 rounded-md border border-dashed border-gray-400 dark:border-gray-600"
      />
    );
  }

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        className="bg-white dark:bg-gray-900 px-4 py-3 mx-2 rounded-md border border-gray-300 dark:border-gray-700 text-sm cursor-grab"
      >
        <div className="flex justify-between items-center gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <IssueTypeIcon type={item.issue_type} />
            <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400 truncate">
              {item.issue_key || projectName}
            </span>
            {isBlocked && (
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-[9px] font-bold uppercase"
                title="Blocked by another open issue"
              >
                <AlertOctagon className="w-2.5 h-2.5" />
                Blocked
              </span>
            )}
            {isOverdue && (
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[9px] font-bold uppercase"
                title="Overdue — past tentative end date"
              >
                <Flag className="w-2.5 h-2.5" />
                Overdue
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {item.story_points !== undefined && item.story_points !== null && (
              <span
                className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
                title="Story Points"
              >
                {item.story_points} SP
              </span>
            )}
            <StackedAvatars users={(item.assignees as Partial<IUser>[]) || []} />
          </div>
        </div>
        <div
          onClick={handleClick}
          className="my-2 cursor-pointer hover:underline w-fit flex items-center gap-1.5"
        >
          <p>{item.title}</p>
          {isOpening && (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />
          )}
        </div>
        <div className="space-x-2">
          {item.priority && (
            <CustomFieldTagRenderer
              color={item.priority.color}
              label={item.priority.label}
            />
          )}
          {item.size && (
            <CustomFieldTagRenderer
              color={item.size.color}
              label={item.size.label}
            />
          )}
          {item.labels?.map((label) => (
            <LabelBadge
              key={label.id}
              color={label.color}
              labelText={label.label}
            />
          ))}
        </div>
      </div>
    </>
  );
};
