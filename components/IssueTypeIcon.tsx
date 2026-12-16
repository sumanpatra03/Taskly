import { Bookmark, Bug, CheckSquare2, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

export const ISSUE_TYPE_META: Record<
  IssueType,
  { label: string; colorClass: string; bgClass: string }
> = {
  epic: {
    label: 'Epic',
    colorClass: 'text-purple-600 dark:text-purple-400',
    bgClass: 'bg-purple-500/15',
  },
  story: {
    label: 'Story',
    colorClass: 'text-emerald-600 dark:text-emerald-400',
    bgClass: 'bg-emerald-500/15',
  },
  task: {
    label: 'Task',
    colorClass: 'text-blue-600 dark:text-blue-400',
    bgClass: 'bg-blue-500/15',
  },
  bug: {
    label: 'Bug',
    colorClass: 'text-red-600 dark:text-red-400',
    bgClass: 'bg-red-500/15',
  },
};

interface IssueTypeIconProps {
  type?: IssueType | null;
  showLabel?: boolean;
  className?: string;
}

export const IssueTypeIcon = ({
  type = 'task',
  showLabel = false,
  className,
}: IssueTypeIconProps) => {
  const normalized: IssueType =
    type && type in ISSUE_TYPE_META ? type : 'task';
  const meta = ISSUE_TYPE_META[normalized];

  const Icon =
    normalized === 'epic'
      ? Zap
      : normalized === 'story'
        ? Bookmark
        : normalized === 'bug'
          ? Bug
          : CheckSquare2;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 shrink-0',
        meta.colorClass,
        className
      )}
      title={meta.label}
    >
      <span
        className={cn(
          'inline-flex items-center justify-center rounded p-0.5',
          meta.bgClass
        )}
      >
        <Icon className="w-3 h-3" />
      </span>
      {showLabel && (
        <span className="text-xs font-medium text-foreground">{meta.label}</span>
      )}
    </span>
  );
};
