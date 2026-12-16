'use client';

import React, { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { AlertOctagon, Link2, Loader2, Plus, Trash2, X } from 'lucide-react';
import { useTaskDetails } from '../Board/TaskDetailsContext';
import { useProjectQueries } from '@/hooks/useProjectQueries';
import { useTaskLinkQueries } from '@/hooks/useTaskLinkQueries';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useProjectAccess } from '@/hooks/useProjectAccess';
import { ProjectAction } from '@/consts';
import { isDoneStatusLabel } from '@/lib/sprint-helpers';
import { IssueTypeIcon } from '@/components/IssueTypeIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { secondaryBtnStyles, successBtnStyles } from '@/app/commonStyles';
import { cn } from '@/lib/utils';

type LinkDirectionOption = 'blocks' | 'blocked_by' | 'relates_to' | 'duplicates';

export const TaskDependencies = () => {
  const params = useParams();
  const projectId = params.projectId as string;
  const { selectedTask } = useTaskDetails();
  const taskId = selectedTask?.id || '';
  const { user } = useCurrentUser();
  const { can } = useProjectAccess({ projectId });
  const canEdit = can(ProjectAction.UPDATE_TASKS);
  const { toast } = useToast();

  const { projectTasks = [], statuses = [] } = useProjectQueries(projectId);
  const {
    linksList,
    isLoadingLinks,
    createLink,
    isCreatingLink,
    deleteLink,
  } = useTaskLinkQueries(taskId, projectId);

  const [isAdding, setIsAdding] = useState(false);
  const [relation, setRelation] = useState<LinkDirectionOption>('blocks');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOtherTaskId, setSelectedOtherTaskId] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const taskMap = useMemo(
    () => new Map(projectTasks.map((t) => [t.id, t])),
    [projectTasks]
  );
  const statusMap = useMemo(
    () => new Map(statuses.map((s) => [s.id, s])),
    [statuses]
  );

  const candidateTasks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return projectTasks
      .filter((t) => t.id !== taskId)
      .filter((t) => {
        if (!q) return true;
        return (
          (t.title || '').toLowerCase().includes(q) ||
          (t.issue_key || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 20);
  }, [projectTasks, taskId, searchTerm]);

  const resolvedLinks = useMemo(() => {
    return linksList
      .map((link) => {
        const isOutgoing = link.source_task_id === taskId;
        const otherTaskId = isOutgoing
          ? link.target_task_id
          : link.source_task_id;
        const otherTask = taskMap.get(otherTaskId);
        const otherStatus = otherTask?.status_id
          ? statusMap.get(otherTask.status_id)
          : undefined;
        const isOtherDone = isDoneStatusLabel(otherStatus?.label);

        let displayLabel = '';
        let isActiveBlocker = false;
        if (link.link_type === 'blocks') {
          displayLabel = isOutgoing ? 'Blocks' : 'Is blocked by';
          isActiveBlocker = !isOutgoing && !isOtherDone;
        } else if (link.link_type === 'relates_to') {
          displayLabel = 'Relates to';
        } else {
          displayLabel = isOutgoing ? 'Duplicates' : 'Duplicated by';
        }

        return {
          link,
          otherTask,
          otherStatus,
          displayLabel,
          isActiveBlocker,
        };
      })
      .filter((item) => !!item.otherTask);
  }, [linksList, taskId, taskMap, statusMap]);

  const handleAddLink = async () => {
    if (!taskId || !selectedOtherTaskId) return;
    try {
      const payload =
        relation === 'blocked_by'
          ? {
              source_task_id: selectedOtherTaskId,
              target_task_id: taskId,
              link_type: 'blocks' as TaskLinkType,
              created_by: user?.id,
            }
          : {
              source_task_id: taskId,
              target_task_id: selectedOtherTaskId,
              link_type: relation as TaskLinkType,
              created_by: user?.id,
            };

      await createLink(payload);
      setIsAdding(false);
      setSelectedOtherTaskId('');
      setSearchTerm('');
      toast({
        title: 'Issue linked',
        description: 'Dependency link added.',
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to link issue',
        description:
          err instanceof Error
            ? err.message
            : 'This dependency link may already exist.',
      });
    }
  };

  const handleDeleteLink = async (linkId: string) => {
    try {
      setDeletingId(linkId);
      await deleteLink(linkId);
    } catch {
      toast({
        variant: 'destructive',
        title: 'Failed to remove link',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const activeBlockerCount = resolvedLinks.filter(
    (l) => l.isActiveBlocker
  ).length;

  return (
    <div className="my-6 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm flex items-center gap-1.5">
            <Link2 className="w-4 h-4 text-muted-foreground" />
            Linked Issues
          </span>
          {activeBlockerCount > 0 && (
            <Badge
              variant="destructive"
              className="text-[10px] px-1.5 py-0 gap-1"
            >
              <AlertOctagon className="w-3 h-3" />
              Blocked ({activeBlockerCount})
            </Badge>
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
            Link issue
          </Button>
        )}
      </div>

      {isLoadingLinks ? (
        <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Loading linked issues...</span>
        </div>
      ) : resolvedLinks.length === 0 && !isAdding ? (
        <p className="text-xs text-muted-foreground italic">
          No linked dependencies yet.
        </p>
      ) : (
        <div className="space-y-1.5">
          {resolvedLinks.map(
            ({ link, otherTask, otherStatus, displayLabel, isActiveBlocker }) => (
              <div
                key={link.id}
                className={cn(
                  'flex items-center justify-between gap-2 p-2 rounded-md border text-xs bg-white dark:bg-gray-950',
                  isActiveBlocker &&
                    'border-red-300/70 dark:border-red-900/60 bg-red-50/30 dark:bg-red-950/10'
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Badge
                    variant={isActiveBlocker ? 'destructive' : 'secondary'}
                    className="text-[10px] shrink-0"
                  >
                    {displayLabel}
                  </Badge>
                  <IssueTypeIcon type={otherTask?.issue_type} />
                  {otherTask?.issue_key && (
                    <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                      {otherTask.issue_key}
                    </span>
                  )}
                  <span className="truncate font-medium">
                    {otherTask?.title}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {otherStatus && (
                    <Badge
                      variant="outline"
                      className="text-[10px]"
                      style={{
                        borderColor: otherStatus.color,
                        color: otherStatus.color,
                      }}
                    >
                      {otherStatus.label}
                    </Badge>
                  )}
                  {canEdit && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={deletingId === link.id}
                      onClick={() => handleDeleteLink(link.id)}
                      className="h-6 w-6 text-muted-foreground hover:text-destructive"
                    >
                      {deletingId === link.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Trash2 className="w-3 h-3" />
                      )}
                    </Button>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      )}

      {isAdding && (
        <div className="p-3 rounded-lg border bg-muted/20 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Link an issue</span>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={relation}
              onChange={(e) =>
                setRelation(e.target.value as LinkDirectionOption)
              }
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="blocks">This issue blocks</option>
              <option value="blocked_by">This issue is blocked by</option>
              <option value="relates_to">Relates to</option>
              <option value="duplicates">Duplicates</option>
            </select>

            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search issue key or title..."
              className="h-8 text-xs"
            />
          </div>

          <select
            value={selectedOtherTaskId}
            onChange={(e) => setSelectedOtherTaskId(e.target.value)}
            className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="">Select target issue...</option>
            {candidateTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.issue_key ? `[${t.issue_key}] ` : ''}
                {t.title}
              </option>
            ))}
          </select>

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
              onClick={handleAddLink}
              disabled={!selectedOtherTaskId || isCreatingLink}
              className={cn(successBtnStyles, 'h-7 text-xs gap-1')}
            >
              {isCreatingLink && <Loader2 className="w-3 h-3 animate-spin" />}
              Link Issue
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
