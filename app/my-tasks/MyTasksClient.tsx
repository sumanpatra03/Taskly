'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckSquare, Flag, Search } from 'lucide-react';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useMyTasksQuery } from '@/hooks/usePmsQueries';
import { formatShortDate, isTaskOverdue } from '@/lib/pms-helpers';
import { isDoneStatusLabel } from '@/lib/sprint-helpers';
import { IssueTypeIcon } from '@/components/IssueTypeIcon';
import { PageLoader } from '@/components/PageLoader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 15;

export const MyTasksClient = () => {
  const { user, isLoading: isLoadingUser } = useCurrentUser();
  const { data: myTasks = [], isLoading } = useMyTasksQuery(user?.id);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | AssignmentRole>('all');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(true);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myTasks.filter((t) => {
      if (hideCompleted && isDoneStatusLabel(t.status_label)) return false;
      if (roleFilter !== 'all' && !t.roles.includes(roleFilter)) return false;
      if (onlyOverdue && !isTaskOverdue(t.endDate, t.status_label)) return false;
      if (q) {
        const hit =
          t.title.toLowerCase().includes(q) ||
          (t.issue_key || '').toLowerCase().includes(q) ||
          t.project_name.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [myTasks, search, roleFilter, onlyOverdue, hideCompleted]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const overdueCount = useMemo(
    () => myTasks.filter((t) => isTaskOverdue(t.endDate, t.status_label)).length,
    [myTasks]
  );
  const openCount = useMemo(
    () => myTasks.filter((t) => !isDoneStatusLabel(t.status_label)).length,
    [myTasks]
  );

  if (isLoadingUser || isLoading) {
    return <PageLoader label="Loading your assigned tasks..." />;
  }

  return (
    <div className="container max-w-6xl py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CheckSquare className="w-6 h-6 text-primary" />
            My Assigned Tasks
          </h1>
          <p className="text-sm text-muted-foreground">
            All tasks assigned to you as a Developer or Tester across every project.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-xs">
            Open: {openCount}
          </Badge>
          {overdueCount > 0 && (
            <Badge variant="destructive" className="text-xs gap-1">
              <Flag className="w-3 h-3" />
              Overdue: {overdueCount}
            </Badge>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search task, key, or project..."
            className="h-8 pl-8 text-xs"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value as 'all' | AssignmentRole);
            setPage(1);
          }}
          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
        >
          <option value="all">All Roles</option>
          <option value="developer">Developer</option>
          <option value="tester">Tester (QA)</option>
        </select>
        <Button
          size="sm"
          variant={onlyOverdue ? 'destructive' : 'outline'}
          className="h-8 text-xs gap-1"
          onClick={() => {
            setOnlyOverdue(!onlyOverdue);
            setPage(1);
          }}
        >
          <Flag className="w-3 h-3" />
          Overdue Only
        </Button>
        <Button
          size="sm"
          variant={hideCompleted ? 'secondary' : 'outline'}
          className="h-8 text-xs"
          onClick={() => {
            setHideCompleted(!hideCompleted);
            setPage(1);
          }}
        >
          {hideCompleted ? 'Hiding Completed' : 'Showing Completed'}
        </Button>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Start (Tent. / Actual)</th>
                <th className="px-4 py-3">End (Tent. / Actual)</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-muted-foreground italic"
                  >
                    No assigned tasks match your filters.
                  </td>
                </tr>
              ) : (
                pageItems.map((task) => {
                  const overdue = isTaskOverdue(task.endDate, task.status_label);
                  return (
                    <tr
                      key={task.id}
                      className="border-b last:border-b-0 hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={`/projects/${task.project_id}/${task.id}`}
                          className="flex items-center gap-2 hover:underline font-medium"
                        >
                          <IssueTypeIcon type={task.issue_type} />
                          {task.issue_key && (
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {task.issue_key}
                            </span>
                          )}
                          <span>{task.title}</span>
                          {overdue && (
                            <Badge
                              variant="destructive"
                              className="text-[9px] px-1.5 py-0 gap-0.5"
                            >
                              <Flag className="w-2.5 h-2.5" />
                              Overdue
                            </Badge>
                          )}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/projects/${task.project_id}`}
                          className="text-muted-foreground hover:text-foreground hover:underline"
                        >
                          {task.project_name}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="outline"
                          className="text-[10px]"
                          style={{
                            borderColor: task.status_color || undefined,
                            color: task.status_color || undefined,
                          }}
                        >
                          {task.status_label || 'None'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {task.roles.map((r) => (
                            <Badge
                              key={r}
                              variant="outline"
                              className={cn(
                                'text-[9px] uppercase',
                                r === 'tester'
                                  ? 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300'
                              )}
                            >
                              {r === 'tester' ? 'QA' : 'Dev'}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {formatShortDate(task.startDate)} /{' '}
                        <span className="text-foreground">
                          {formatShortDate(task.actual_start_date)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        <span className={cn(overdue && 'text-red-600 font-semibold')}>
                          {formatShortDate(task.endDate)}
                        </span>{' '}
                        /{' '}
                        <span className="text-foreground">
                          {formatShortDate(task.actual_end_date)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Page {safePage} of {totalPages} ({filtered.length} tasks)
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="h-7 text-xs"
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="h-7 text-xs"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
