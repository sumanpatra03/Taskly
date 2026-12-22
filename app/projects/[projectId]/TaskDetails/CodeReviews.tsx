'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import { GitPullRequestDraft, Loader2, Plus, Trash2, X } from 'lucide-react';
import { useTaskDetails } from '../Board/TaskDetailsContext';
import { useReviewsQueries } from '@/hooks/usePmsQueries';
import { useProjectQueries } from '@/hooks/useProjectQueries';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useProjectAccess } from '@/hooks/useProjectAccess';
import { ProjectAction } from '@/consts';
import { REVIEW_STATUS_META, isMissingSchemaError } from '@/lib/pms-helpers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { secondaryBtnStyles, successBtnStyles } from '@/app/commonStyles';
import { cn } from '@/lib/utils';

export const CodeReviews = () => {
  const params = useParams();
  const projectId = params.projectId as string;
  const { selectedTask } = useTaskDetails();
  const taskId = selectedTask?.id || '';
  const { user } = useCurrentUser();
  const { members = [] } = useProjectQueries(projectId);
  const { can } = useProjectAccess({ projectId });
  const canEdit = can(ProjectAction.UPDATE_TASKS);
  const { toast } = useToast();

  const {
    taskReviews,
    isLoadingTaskReviews,
    createReview,
    isCreatingReview,
    updateReview,
    deleteReview,
  } = useReviewsQueries(projectId, taskId);

  const [isAdding, setIsAdding] = useState(false);
  const [reviewerId, setReviewerId] = useState(user?.id || '');
  const [status, setStatus] = useState<ReviewStatus>('pending');
  const [comments, setComments] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!taskId) return;
    try {
      await createReview({
        project_id: projectId,
        task_id: taskId,
        reviewer_id: reviewerId || user?.id || null,
        status,
        comments: comments.trim(),
      });
      setIsAdding(false);
      setStatus('pending');
      setComments('');
      toast({ title: 'Code review added' });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to add review',
        description: isMissingSchemaError(err)
          ? 'Run supabase_pms_features_migration.sql in Supabase first.'
          : err instanceof Error
            ? err.message
            : 'Please try again.',
      });
    }
  };

  const handleStatusChange = async (id: string, nextStatus: ReviewStatus) => {
    try {
      await updateReview({ id, updates: { status: nextStatus } });
    } catch {
      toast({ variant: 'destructive', title: 'Failed to update review' });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setDeletingId(id);
      await deleteReview(id);
    } catch {
      toast({ variant: 'destructive', title: 'Failed to delete review' });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="my-6 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-sm flex items-center gap-1.5">
          <GitPullRequestDraft className="w-4 h-4 text-muted-foreground" />
          Code Reviews
          {taskReviews.length > 0 && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
              {taskReviews.length}
            </Badge>
          )}
        </span>
        {canEdit && !isAdding && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setReviewerId(user?.id || '');
              setIsAdding(true);
            }}
            className="h-7 text-xs gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Review
          </Button>
        )}
      </div>

      {isLoadingTaskReviews ? (
        <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Loading reviews...</span>
        </div>
      ) : taskReviews.length === 0 && !isAdding ? (
        <p className="text-xs text-muted-foreground italic">
          No code reviews recorded yet.
        </p>
      ) : (
        <div className="space-y-1.5">
          {taskReviews.map((review) => {
            const meta = REVIEW_STATUS_META[review.status];
            return (
              <div
                key={review.id}
                className="p-2.5 rounded-md border bg-white dark:bg-gray-950 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium truncate">
                      {review.reviewer?.name || 'Reviewer'}
                    </span>
                    {review.created_at && (
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(review.created_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {canEdit ? (
                      <select
                        value={review.status}
                        onChange={(e) =>
                          handleStatusChange(
                            review.id,
                            e.target.value as ReviewStatus
                          )
                        }
                        className={cn(
                          'h-6 rounded-md border px-1.5 text-[10px] font-medium bg-background',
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
                        className={cn('text-[10px] px-1.5 py-0', meta.className)}
                      >
                        {meta.label}
                      </Badge>
                    )}
                    {canEdit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={deletingId === review.id}
                        onClick={() => handleDelete(review.id)}
                        className="h-6 w-6 text-muted-foreground hover:text-destructive"
                      >
                        {deletingId === review.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Trash2 className="w-3 h-3" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>
                {review.comments && (
                  <p className="text-muted-foreground whitespace-pre-wrap">
                    {review.comments}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isAdding && (
        <div className="p-3 rounded-lg border bg-muted/20 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">New Code Review</span>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Reviewer</Label>
              <select
                value={reviewerId}
                onChange={(e) => setReviewerId(e.target.value)}
                className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
              >
                {user && <option value={user.id}>{user.name} (You)</option>}
                {members
                  .filter((m) => m.id !== user?.id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Decision</Label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ReviewStatus)}
                className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="changes_requested">Changes Requested</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Review Comments</Label>
            <Textarea
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Feedback, edge cases, PR notes..."
              className="min-h-[60px] text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setIsAdding(false)}
              className={cn(secondaryBtnStyles, 'h-7 text-xs')}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleCreate}
              disabled={isCreatingReview}
              className={cn(successBtnStyles, 'h-7 text-xs gap-1')}
            >
              {isCreatingReview && <Loader2 className="w-3 h-3 animate-spin" />}
              Save Review
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
