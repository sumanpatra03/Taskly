'use client';

import React, { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { Clock, Info, Loader2, Plus, Trash2 } from 'lucide-react';
import { useTaskDetails } from '../Board/TaskDetailsContext';
import { useTimeSheetsQueries } from '@/hooks/usePmsQueries';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import {
  computeDurationMinutes,
  formatMinutes,
  getPerUserTimeBreakdown,
  isMissingSchemaError,
  toDateInputValue,
} from '@/lib/pms-helpers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useToast } from '@/components/ui/use-toast';
import { successBtnStyles } from '@/app/commonStyles';
import { cn } from '@/lib/utils';

export const TaskTimeLogs = () => {
  const params = useParams();
  const projectId = params.projectId as string;
  const { selectedTask } = useTaskDetails();
  const taskId = selectedTask?.id || '';
  const { user } = useCurrentUser();
  const { toast } = useToast();

  const {
    taskTimeSheets,
    isLoadingTaskTimeSheets,
    createTimeSheet,
    isCreatingTimeSheet,
    deleteTimeSheet,
  } = useTimeSheetsQueries({ projectId, taskId });

  const [isOpen, setIsOpen] = useState(false);
  const [date, setDate] = useState(() => toDateInputValue(new Date()));
  const [fromTime, setFromTime] = useState('10:00');
  const [toTime, setToTime] = useState('11:00');
  const [note, setNote] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const totalMinutes = useMemo(
    () =>
      taskTimeSheets.reduce(
        (sum, entry) => sum + (entry.is_holiday ? 0 : entry.duration_minutes || 0),
        0
      ),
    [taskTimeSheets]
  );

  const breakdown = useMemo(
    () => getPerUserTimeBreakdown(taskTimeSheets),
    [taskTimeSheets]
  );

  const previewMinutes = computeDurationMinutes(fromTime, toTime);

  const handleLogTime = async () => {
    if (!user?.id || !taskId) return;
    if (previewMinutes <= 0) {
      toast({
        variant: 'destructive',
        title: 'Invalid time range',
        description: 'End time must be after start time.',
      });
      return;
    }
    try {
      await createTimeSheet({
        user_id: user.id,
        project_id: projectId,
        task_id: taskId,
        date,
        is_holiday: false,
        from_time: fromTime,
        to_time: toTime,
        note: note.trim(),
      });
      setNote('');
      setIsOpen(false);
      toast({ title: `Logged ${formatMinutes(previewMinutes)}` });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to log time',
        description: isMissingSchemaError(err)
          ? 'Run supabase_pms_features_migration.sql in Supabase first.'
          : err instanceof Error
            ? err.message
            : 'Please try again.',
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setDeletingId(id);
      await deleteTimeSheet(id);
    } catch {
      toast({ variant: 'destructive', title: 'Failed to remove entry' });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="py-2 space-y-2">
      <div className="flex justify-between items-center text-gray-500">
        <span className="text-xs flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          Time Logged
          {isLoadingTaskTimeSheets && (
            <Loader2 className="w-3 h-3 animate-spin" />
          )}
        </span>
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="text-xs text-primary hover:underline inline-flex items-center gap-0.5"
            >
              <Plus className="w-3 h-3" />
              Log
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-64 mr-4 space-y-2.5">
            <p className="text-xs font-semibold">Log Work Time (24h)</p>
            <div className="space-y-1">
              <Label className="text-[11px]">Date</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-7 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px]">From</Label>
                <Input
                  type="time"
                  value={fromTime}
                  onChange={(e) => setFromTime(e.target.value)}
                  className="h-7 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">To</Label>
                <Input
                  type="time"
                  value={toTime}
                  onChange={(e) => setToTime(e.target.value)}
                  className="h-7 text-xs"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Note</Label>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What did you work on?"
                className="h-7 text-xs"
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-muted-foreground">
                Duration: <strong>{formatMinutes(previewMinutes)}</strong>
              </span>
              <Button
                type="button"
                size="sm"
                onClick={handleLogTime}
                disabled={isCreatingTimeSheet || previewMinutes <= 0}
                className={cn(successBtnStyles, 'h-7 text-xs px-2.5')}
              >
                {isCreatingTimeSheet && (
                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                )}
                Save
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-sm font-semibold text-foreground">
          {formatMinutes(totalMinutes)}
        </span>
        {breakdown.length > 0 && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="text-xs space-y-1">
                <p className="font-semibold">Time breakdown</p>
                {breakdown.map((b) => (
                  <div
                    key={b.userId}
                    className="flex items-center justify-between gap-4"
                  >
                    <span>{b.name}</span>
                    <span className="font-mono">{formatMinutes(b.minutes)}</span>
                  </div>
                ))}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      {taskTimeSheets.length > 0 && (
        <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
          {taskTimeSheets.slice(0, 5).map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-1 text-[11px] text-muted-foreground bg-muted/40 rounded px-2 py-1"
            >
              <span className="truncate">
                {entry.date} · {formatMinutes(entry.duration_minutes)}
              </span>
              {entry.user_id === user?.id && (
                <button
                  type="button"
                  disabled={deletingId === entry.id}
                  onClick={() => handleDelete(entry.id)}
                  className="hover:text-destructive shrink-0"
                  title="Delete entry"
                >
                  {deletingId === entry.id ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Trash2 className="w-3 h-3" />
                  )}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
