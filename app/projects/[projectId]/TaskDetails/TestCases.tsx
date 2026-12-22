'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import {
  ClipboardCheck,
  ChevronDown,
  ChevronRight,
  Loader2,
  Paperclip,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useTaskDetails } from '../Board/TaskDetailsContext';
import { useTestCasesQueries } from '@/hooks/usePmsQueries';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useProjectAccess } from '@/hooks/useProjectAccess';
import { ProjectAction } from '@/consts';
import {
  TEST_CASE_PRIORITY_META,
  TEST_CASE_STATUS_META,
  isMissingSchemaError,
} from '@/lib/pms-helpers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { secondaryBtnStyles, successBtnStyles } from '@/app/commonStyles';
import { cn } from '@/lib/utils';

export const TestCases = () => {
  const params = useParams();
  const projectId = params.projectId as string;
  const { selectedTask } = useTaskDetails();
  const taskId = selectedTask?.id || '';
  const { user } = useCurrentUser();
  const { can } = useProjectAccess({ projectId });
  const canEdit = can(ProjectAction.UPDATE_TASKS);
  const { toast } = useToast();

  const {
    taskTestCases,
    isLoadingTaskTestCases,
    createTestCase,
    isCreatingTestCase,
    updateTestCase,
    deleteTestCase,
  } = useTestCasesQueries(projectId, taskId);

  const [isAdding, setIsAdding] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TestCasePriority>('medium');
  const [status, setStatus] = useState<TestCaseStatus>('not_tested');
  const [testSteps, setTestSteps] = useState('');
  const [expectedResult, setExpectedResult] = useState('');
  const [actualResult, setActualResult] = useState('');
  const [comments, setComments] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

  const resetForm = () => {
    setTitle('');
    setPriority('medium');
    setStatus('not_tested');
    setTestSteps('');
    setExpectedResult('');
    setActualResult('');
    setComments('');
    setStartDate('');
    setEndDate('');
    setAttachmentUrl('');
    setAttachmentName('');
  };

  const handleCreate = async () => {
    if (!title.trim() || !taskId) return;
    try {
      const attachments: IAttachmentItem[] = attachmentUrl.trim()
        ? [
            {
              id: crypto.randomUUID(),
              name: attachmentName.trim() || attachmentUrl.trim(),
              url: attachmentUrl.trim(),
              uploaded_at: new Date().toISOString(),
            },
          ]
        : [];
      await createTestCase({
        project_id: projectId,
        task_id: taskId,
        written_by: user?.id || null,
        title: title.trim(),
        priority,
        status,
        test_steps: testSteps.trim(),
        expected_result: expectedResult.trim(),
        actual_result: actualResult.trim(),
        comments: comments.trim(),
        start_date: startDate || null,
        end_date: endDate || null,
        attachments,
      });
      resetForm();
      setIsAdding(false);
      toast({ title: 'Test case added' });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to add test case',
        description: isMissingSchemaError(err)
          ? 'Run supabase_pms_features_migration.sql in Supabase first.'
          : err instanceof Error
            ? err.message
            : 'Please try again.',
      });
    }
  };

  const handleStatusChange = async (id: string, nextStatus: TestCaseStatus) => {
    try {
      await updateTestCase({ id, updates: { status: nextStatus } });
    } catch {
      toast({ variant: 'destructive', title: 'Failed to update status' });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setDeletingId(id);
      await deleteTestCase(id);
    } catch {
      toast({ variant: 'destructive', title: 'Failed to delete test case' });
    } finally {
      setDeletingId(null);
    }
  };

  const passedCount = taskTestCases.filter((tc) => tc.status === 'passed').length;
  const failedCount = taskTestCases.filter((tc) => tc.status === 'failed').length;

  return (
    <div className="my-6 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-sm flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4 text-muted-foreground" />
            Test Cases
          </span>
          {taskTestCases.length > 0 && (
            <div className="flex items-center gap-1.5 text-[10px]">
              <Badge variant="outline" className={TEST_CASE_STATUS_META.passed.className}>
                {passedCount} passed
              </Badge>
              {failedCount > 0 && (
                <Badge variant="outline" className={TEST_CASE_STATUS_META.failed.className}>
                  {failedCount} failed
                </Badge>
              )}
            </div>
          )}
        </div>
        {canEdit && !isAdding && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsAdding(true)}
            className="h-7 text-xs gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Test Case
          </Button>
        )}
      </div>

      {isLoadingTaskTestCases ? (
        <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Loading test cases...</span>
        </div>
      ) : taskTestCases.length === 0 && !isAdding ? (
        <p className="text-xs text-muted-foreground italic">
          No QA test cases attached yet.
        </p>
      ) : (
        <div className="space-y-1.5">
          {taskTestCases.map((tc) => {
            const isExpanded = expandedId === tc.id;
            const priorityMeta = TEST_CASE_PRIORITY_META[tc.priority];
            const statusMeta = TEST_CASE_STATUS_META[tc.status];
            return (
              <div
                key={tc.id}
                className="rounded-md border bg-white dark:bg-gray-950 text-xs overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 p-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : tc.id)}
                    className="flex items-center gap-1.5 min-w-0 text-left flex-1"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    )}
                    <span className="font-medium truncate">{tc.title}</span>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge
                      variant="outline"
                      className={cn('text-[10px] px-1.5 py-0', priorityMeta.className)}
                    >
                      {priorityMeta.label}
                    </Badge>
                    {canEdit ? (
                      <select
                        value={tc.status}
                        onChange={(e) =>
                          handleStatusChange(tc.id, e.target.value as TestCaseStatus)
                        }
                        className={cn(
                          'h-6 rounded-md border px-1.5 text-[10px] font-medium bg-background',
                          statusMeta.className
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
                        className={cn('text-[10px] px-1.5 py-0', statusMeta.className)}
                      >
                        {statusMeta.label}
                      </Badge>
                    )}
                    {canEdit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={deletingId === tc.id}
                        onClick={() => handleDelete(tc.id)}
                        className="h-6 w-6 text-muted-foreground hover:text-destructive"
                      >
                        {deletingId === tc.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Trash2 className="w-3 h-3" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t bg-muted/20 p-3 space-y-2 text-xs">
                    {tc.test_steps && (
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Test Steps
                        </span>
                        <p className="whitespace-pre-wrap mt-0.5">{tc.test_steps}</p>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {tc.expected_result && (
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Expected Result
                          </span>
                          <p className="whitespace-pre-wrap mt-0.5">
                            {tc.expected_result}
                          </p>
                        </div>
                      )}
                      {tc.actual_result && (
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Actual Result
                          </span>
                          <p className="whitespace-pre-wrap mt-0.5">
                            {tc.actual_result}
                          </p>
                        </div>
                      )}
                    </div>
                    {tc.comments && (
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Comments
                        </span>
                        <p className="whitespace-pre-wrap mt-0.5">{tc.comments}</p>
                      </div>
                    )}
                    {tc.attachments && tc.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {tc.attachments.map((att) => (
                          <a
                            key={att.id}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline bg-background border rounded px-2 py-0.5"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span>{att.name}</span>
                          </a>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center gap-3 text-[10px] text-muted-foreground pt-1">
                      {tc.author?.name && <span>Written by {tc.author.name}</span>}
                      {(tc.start_date || tc.end_date) && (
                        <span>
                          {tc.start_date || '?'} → {tc.end_date || '?'}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isAdding && (
        <div className="p-3 rounded-lg border bg-muted/20 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">New Test Case</span>
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                resetForm();
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            <Label className="text-[11px]">Title *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Verify password reset link expires after 1h"
              className="h-8 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Priority</Label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TestCasePriority)}
                className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Status</Label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TestCaseStatus)}
                className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="not_tested">Not Tested</option>
                <option value="passed">Passed</option>
                <option value="failed">Failed</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Start Date</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">End Date</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-[11px]">Test Steps</Label>
            <Textarea
              value={testSteps}
              onChange={(e) => setTestSteps(e.target.value)}
              placeholder="1. Open login page..."
              className="min-h-[60px] text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Expected Result</Label>
              <Textarea
                value={expectedResult}
                onChange={(e) => setExpectedResult(e.target.value)}
                placeholder="Expected behavior..."
                className="min-h-[54px] text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Actual Result</Label>
              <Textarea
                value={actualResult}
                onChange={(e) => setActualResult(e.target.value)}
                placeholder="Observed behavior..."
                className="min-h-[54px] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Attachment Label (optional)</Label>
              <Input
                value={attachmentName}
                onChange={(e) => setAttachmentName(e.target.value)}
                placeholder="e.g. Screenshot"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Attachment URL (optional)</Label>
              <Input
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
                placeholder="https://..."
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-[11px]">Comments</Label>
            <Input
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Optional notes..."
              className="h-8 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setIsAdding(false);
                resetForm();
              }}
              className={cn(secondaryBtnStyles, 'h-7 text-xs')}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleCreate}
              disabled={!title.trim() || isCreatingTestCase}
              className={cn(successBtnStyles, 'h-7 text-xs gap-1')}
            >
              {isCreatingTestCase && <Loader2 className="w-3 h-3 animate-spin" />}
              Save Test Case
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
