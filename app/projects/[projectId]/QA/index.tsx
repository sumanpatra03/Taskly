'use client';

import React, { useMemo, useState } from 'react';
import { ClipboardCheck, GitPullRequestDraft, Loader2, Trash2 } from 'lucide-react';
import { useReviewsQueries, useTestCasesQueries } from '@/hooks/usePmsQueries';
import { useProjectAccess } from '@/hooks/useProjectAccess';
import { ProjectAction } from '@/consts';
import {
  REVIEW_STATUS_META,
  TEST_CASE_PRIORITY_META,
  TEST_CASE_STATUS_META,
} from '@/lib/pms-helpers';
import { PageLoader } from '@/components/PageLoader';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

interface QAViewProps {
  projectId: string;
}

export const QAView = ({ projectId }: QAViewProps) => {
  const { can } = useProjectAccess({ projectId });
  const canEdit = can(ProjectAction.UPDATE_TASKS);
  const { toast } = useToast();

  const {
    projectTestCases,
    isLoadingProjectTestCases,
    updateTestCase,
    deleteTestCase,
  } = useTestCasesQueries(projectId);
  const {
    projectReviews,
    isLoadingProjectReviews,
    updateReview,
    deleteReview,
  } = useReviewsQueries(projectId);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [reviewFilter, setReviewFilter] = useState<string>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredTestCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projectTestCases.filter((tc) => {
      if (statusFilter !== 'all' && tc.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && tc.priority !== priorityFilter) return false;
      if (q) {
        const hit =
          tc.title.toLowerCase().includes(q) ||
          (tc.task?.title || '').toLowerCase().includes(q) ||
          (tc.task?.issue_key || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [projectTestCases, search, statusFilter, priorityFilter]);

  const filteredReviews = useMemo(() => {
    return projectReviews.filter(
      (r) => reviewFilter === 'all' || r.status === reviewFilter
    );
  }, [projectReviews, reviewFilter]);

  const stats = useMemo(() => {
    const total = projectTestCases.length;
    const passed = projectTestCases.filter((t) => t.status === 'passed').length;
    const failed = projectTestCases.filter((t) => t.status === 'failed').length;
    const blocked = projectTestCases.filter((t) => t.status === 'blocked').length;
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
    return { total, passed, failed, blocked, passRate };
  }, [projectTestCases]);

  if (isLoadingProjectTestCases || isLoadingProjectReviews) {
    return <PageLoader label="Loading QA test cases & reviews..." />;
  }

  return (
    <div className="py-4 px-2 sm:px-4 space-y-4">
      <div>
        <h2 className="text-base font-semibold flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-primary" />
          QA Test Cases & Code Reviews
        </h2>
        <p className="text-xs text-muted-foreground">
          Track project-wide test execution results and code review sign-offs. Add entries directly inside any task&apos;s detail drawer.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Total Test Cases
            </p>
            <p className="text-2xl font-bold mt-1">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Pass Rate
            </p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {stats.passRate}%
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Failed / Blocked
            </p>
            <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">
              {stats.failed + stats.blocked}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Code Reviews
            </p>
            <p className="text-2xl font-bold mt-1">{projectReviews.length}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="test-cases">
        <TabsList>
          <TabsTrigger value="test-cases" className="text-xs gap-1.5">
            <ClipboardCheck className="w-3.5 h-3.5" />
            Test Cases ({projectTestCases.length})
          </TabsTrigger>
          <TabsTrigger value="reviews" className="text-xs gap-1.5">
            <GitPullRequestDraft className="w-3.5 h-3.5" />
            Code Reviews ({projectReviews.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="test-cases" className="space-y-3 mt-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search test case or issue..."
              className="h-8 w-56 text-xs bg-white dark:bg-gray-950"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="not_tested">Not Tested</option>
              <option value="passed">Passed</option>
              <option value="failed">Failed</option>
              <option value="blocked">Blocked</option>
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="all">All Priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div className="rounded-xl border bg-white dark:bg-gray-950 overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2.5">Title</th>
                  <th className="px-3 py-2.5">Task</th>
                  <th className="px-3 py-2.5">Author</th>
                  <th className="px-3 py-2.5">Priority</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 w-10" />
                </tr>
              </thead>
              <tbody>
                {filteredTestCases.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-muted-foreground italic"
                    >
                      No test cases match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredTestCases.map((tc) => {
                    const pMeta = TEST_CASE_PRIORITY_META[tc.priority];
                    const sMeta = TEST_CASE_STATUS_META[tc.status];
                    return (
                      <tr
                        key={tc.id}
                        className="border-b last:border-b-0 hover:bg-muted/30"
                      >
                        <td className="px-3 py-2.5 font-medium">{tc.title}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">
                          {tc.task?.issue_key && (
                            <span className="font-mono mr-1">
                              {tc.task.issue_key}
                            </span>
                          )}
                          {tc.task?.title || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">
                          {tc.author?.name || '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge
                            variant="outline"
                            className={cn('text-[10px]', pMeta.className)}
                          >
                            {pMeta.label}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          {canEdit ? (
                            <select
                              value={tc.status}
                              onChange={async (e) => {
                                try {
                                  await updateTestCase({
                                    id: tc.id,
                                    updates: {
                                      status: e.target.value as TestCaseStatus,
                                    },
                                  });
                                } catch {
                                  toast({
                                    variant: 'destructive',
                                    title: 'Failed to update status',
                                  });
                                }
                              }}
                              className={cn(
                                'h-6 rounded border px-1.5 text-[10px] font-medium bg-background',
                                sMeta.className
                              )}
                            >
                              <option value="not_tested">Not Tested</option>
                              <option value="passed">Passed</option>
                              <option value="failed">Failed</option>
                              <option value="blocked">Blocked</option>
                            </select>
                          ) : (
                            <Badge
                              variant="outline"
                              className={cn('text-[10px]', sMeta.className)}
                            >
                              {sMeta.label}
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          {canEdit && (
                            <button
                              type="button"
                              disabled={deletingId === tc.id}
                              onClick={async () => {
                                setDeletingId(tc.id);
                                try {
                                  await deleteTestCase(tc.id);
                                } finally {
                                  setDeletingId(null);
                                }
                              }}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              {deletingId === tc.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="reviews" className="space-y-3 mt-3">
          <select
            value={reviewFilter}
            onChange={(e) => setReviewFilter(e.target.value)}
            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="all">All Review Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="changes_requested">Changes Requested</option>
            <option value="rejected">Rejected</option>
          </select>

          <div className="rounded-xl border bg-white dark:bg-gray-950 overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2.5">Task</th>
                  <th className="px-3 py-2.5">Reviewer</th>
                  <th className="px-3 py-2.5">Comments</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 w-10" />
                </tr>
              </thead>
              <tbody>
                {filteredReviews.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-muted-foreground italic"
                    >
                      No code reviews match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredReviews.map((r) => {
                    const meta = REVIEW_STATUS_META[r.status];
                    return (
                      <tr
                        key={r.id}
                        className="border-b last:border-b-0 hover:bg-muted/30"
                      >
                        <td className="px-3 py-2.5 font-medium">
                          {r.task?.issue_key && (
                            <span className="font-mono text-muted-foreground mr-1">
                              {r.task.issue_key}
                            </span>
                          )}
                          {r.task?.title || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">
                          {r.reviewer?.name || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground max-w-sm truncate">
                          {r.comments || '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          {canEdit ? (
                            <select
                              value={r.status}
                              onChange={async (e) => {
                                try {
                                  await updateReview({
                                    id: r.id,
                                    updates: {
                                      status: e.target.value as ReviewStatus,
                                    },
                                  });
                                } catch {
                                  toast({
                                    variant: 'destructive',
                                    title: 'Failed to update review',
                                  });
                                }
                              }}
                              className={cn(
                                'h-6 rounded border px-1.5 text-[10px] font-medium bg-background',
                                meta.className
                              )}
                            >
                              <option value="pending">Pending</option>
                              <option value="approved">Approved</option>
                              <option value="changes_requested">
                                Changes Requested
                              </option>
                              <option value="rejected">Rejected</option>
                            </select>
                          ) : (
                            <Badge
                              variant="outline"
                              className={cn('text-[10px]', meta.className)}
                            >
                              {meta.label}
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => deleteReview(r.id)}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
