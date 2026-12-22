'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import {
  ChevronDown,
  FilterX,
  Flag,
  Search,
  User as UserIcon,
  UserX,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isTaskOverdue } from '@/lib/pms-helpers';

export interface TaskFilters {
  search: string;
  onlyMine: boolean;
  unassigned: boolean;
  onlyOverdue?: boolean;
  assigneeId: string | null;
  priorityId: string | null;
  labelId: string | null;
  issueType?: IssueType | null;
}

export const defaultTaskFilters: TaskFilters = {
  search: '',
  onlyMine: false,
  unassigned: false,
  onlyOverdue: false,
  assigneeId: null,
  priorityId: null,
  labelId: null,
  issueType: null,
};

export function filterProjectTasks(
  tasks: ITaskWithOptions[],
  filters: TaskFilters,
  currentUserId?: string | null,
  statuses?: IStatus[]
): ITaskWithOptions[] {
  const q = filters.search.trim().toLowerCase();
  const statusMap = statuses ? new Map(statuses.map((s) => [s.id, s])) : null;

  return tasks.filter((task) => {
    if (q) {
      const titleMatch = (task.title || '').toLowerCase().includes(q);
      const keyMatch = (task.issue_key || '').toLowerCase().includes(q);
      if (!titleMatch && !keyMatch) return false;
    }

    if (filters.onlyMine && currentUserId) {
      const isAssignedToMe = task.assignees?.some(
        (a) => a.id === currentUserId
      );
      if (!isAssignedToMe) return false;
    }

    if (filters.unassigned) {
      if (task.assignees && task.assignees.length > 0) return false;
    }

    if (filters.onlyOverdue) {
      const statusLabel =
        statusMap && task.status_id ? statusMap.get(task.status_id)?.label : null;
      if (!isTaskOverdue(task.endDate, statusLabel)) return false;
    }

    if (filters.assigneeId) {
      const hasAssignee = task.assignees?.some(
        (a) => a.id === filters.assigneeId
      );
      if (!hasAssignee) return false;
    }

    if (filters.priorityId) {
      if (task.priority?.id !== filters.priorityId) return false;
    }

    if (filters.labelId) {
      const hasLabel = task.labels?.some((l) => l.id === filters.labelId);
      if (!hasLabel) return false;
    }

    if (filters.issueType) {
      if ((task.issue_type || 'task') !== filters.issueType) return false;
    }

    return true;
  });
}

interface TaskFilterBarProps {
  filters: TaskFilters;
  onChange: (filters: TaskFilters) => void;
  members?: Partial<IUser>[];
  priorities?: IPriority[];
  labels?: ILabel[];
  showIssueTypeFilter?: boolean;
  totalCount?: number;
  filteredCount?: number;
}

export const TaskFilterBar = ({
  filters,
  onChange,
  members = [],
  priorities = [],
  labels = [],
  showIssueTypeFilter = false,
  totalCount,
  filteredCount,
}: TaskFilterBarProps) => {
  const activeCount =
    (filters.onlyMine ? 1 : 0) +
    (filters.unassigned ? 1 : 0) +
    (filters.onlyOverdue ? 1 : 0) +
    (filters.assigneeId ? 1 : 0) +
    (filters.priorityId ? 1 : 0) +
    (filters.labelId ? 1 : 0) +
    (filters.issueType ? 1 : 0) +
    (filters.search.trim() ? 1 : 0);

  const selectedAssignee = members.find((m) => m.id === filters.assigneeId);
  const selectedPriority = priorities.find((p) => p.id === filters.priorityId);
  const selectedLabel = labels.find((l) => l.id === filters.labelId);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2 px-1">
      <div className="flex flex-wrap items-center gap-2">
        {/* Search */}
        <div className="relative w-48 sm:w-56">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Search issues..."
            className="h-8 pl-8 text-xs bg-white dark:bg-gray-950"
          />
        </div>

        {/* My Issues Quick Toggle */}
        <Button
          type="button"
          size="sm"
          variant={filters.onlyMine ? 'default' : 'outline'}
          onClick={() =>
            onChange({
              ...filters,
              onlyMine: !filters.onlyMine,
              unassigned: false,
            })
          }
          className="h-8 text-xs gap-1.5"
        >
          <UserIcon className="w-3.5 h-3.5" />
          <span>My Issues</span>
        </Button>

        {/* Unassigned Quick Toggle */}
        <Button
          type="button"
          size="sm"
          variant={filters.unassigned ? 'default' : 'outline'}
          onClick={() =>
            onChange({
              ...filters,
              unassigned: !filters.unassigned,
              onlyMine: false,
              assigneeId: null,
            })
          }
          className="h-8 text-xs gap-1.5"
        >
          <UserX className="w-3.5 h-3.5" />
          <span>Unassigned</span>
        </Button>

        {/* Overdue Quick Toggle */}
        <Button
          type="button"
          size="sm"
          variant={filters.onlyOverdue ? 'destructive' : 'outline'}
          onClick={() =>
            onChange({
              ...filters,
              onlyOverdue: !filters.onlyOverdue,
            })
          }
          className="h-8 text-xs gap-1.5"
        >
          <Flag className="w-3.5 h-3.5" />
          <span>Overdue</span>
        </Button>

        {/* Assignee Dropdown */}
        {members.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant={filters.assigneeId ? 'secondary' : 'outline'}
                className="h-8 text-xs gap-1"
              >
                <span className="max-w-[90px] truncate">
                  {selectedAssignee ? selectedAssignee.name : 'Assignee'}
                </span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Filter by Assignee
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onChange({ ...filters, assigneeId: null })}
                className="text-xs"
              >
                All Assignees
              </DropdownMenuItem>
              {members.map((m) => (
                <DropdownMenuItem
                  key={m.id}
                  onClick={() =>
                    onChange({
                      ...filters,
                      assigneeId: m.id || null,
                      unassigned: false,
                    })
                  }
                  className="text-xs"
                >
                  {m.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {/* Priority Dropdown */}
        {priorities.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant={filters.priorityId ? 'secondary' : 'outline'}
                className="h-8 text-xs gap-1"
              >
                <span>
                  {selectedPriority ? selectedPriority.label : 'Priority'}
                </span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-44">
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Filter by Priority
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onChange({ ...filters, priorityId: null })}
                className="text-xs"
              >
                All Priorities
              </DropdownMenuItem>
              {priorities.map((p) => (
                <DropdownMenuItem
                  key={p.id}
                  onClick={() => onChange({ ...filters, priorityId: p.id })}
                  className="text-xs flex items-center gap-2"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  <span>{p.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {/* Label Dropdown */}
        {labels.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant={filters.labelId ? 'secondary' : 'outline'}
                className="h-8 text-xs gap-1"
              >
                <span className="max-w-[90px] truncate">
                  {selectedLabel ? selectedLabel.label : 'Label'}
                </span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-44">
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Filter by Label
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onChange({ ...filters, labelId: null })}
                className="text-xs"
              >
                All Labels
              </DropdownMenuItem>
              {labels.map((l) => (
                <DropdownMenuItem
                  key={l.id}
                  onClick={() => onChange({ ...filters, labelId: l.id })}
                  className="text-xs flex items-center gap-2"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: l.color }}
                  />
                  <span className="truncate">{l.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {/* Issue Type Dropdown (shown when Issue Types are enabled) */}
        {showIssueTypeFilter && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant={filters.issueType ? 'secondary' : 'outline'}
                className="h-8 text-xs gap-1 capitalize"
              >
                <span>{filters.issueType || 'Type'}</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-36">
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Issue Type
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onChange({ ...filters, issueType: null })}
                className="text-xs"
              >
                All Types
              </DropdownMenuItem>
              {(['epic', 'story', 'task', 'bug'] as IssueType[]).map((t) => (
                <DropdownMenuItem
                  key={t}
                  onClick={() => onChange({ ...filters, issueType: t })}
                  className="text-xs capitalize"
                >
                  {t}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {/* Clear Filters */}
        {activeCount > 0 && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onChange(defaultTaskFilters)}
            className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground gap-1"
          >
            <FilterX className="w-3.5 h-3.5" />
            <span>Clear</span>
            <Badge
              variant="secondary"
              className={cn('ml-0.5 px-1.5 py-0 text-[10px]')}
            >
              {activeCount}
            </Badge>
          </Button>
        )}
      </div>

      {typeof totalCount === 'number' && typeof filteredCount === 'number' && (
        <span className="text-[11px] text-muted-foreground px-1">
          {filteredCount === totalCount
            ? `${totalCount} ${totalCount === 1 ? 'issue' : 'issues'}`
            : `Showing ${filteredCount} of ${totalCount} issues`}
        </span>
      )}
    </div>
  );
};
