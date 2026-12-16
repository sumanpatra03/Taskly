'use client';

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { primaryBtnStyles, secondaryBtnStyles } from '@/app/commonStyles';
import { cn } from '@/lib/utils';
import { CheckCircle2, Loader2, Play, AlertTriangle } from 'lucide-react';

const toDateInputValue = (iso?: string | null, fallbackDaysFromNow = 0) => {
  if (iso) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
  }
  const d = new Date();
  d.setDate(d.getDate() + fallbackDaysFromNow);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

interface StartSprintDialogProps {
  sprint: ISprint | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (payload: {
    name: string;
    goal: string;
    start_date: string;
    end_date: string;
  }) => Promise<void>;
}

export const StartSprintDialog = ({
  sprint,
  open,
  onOpenChange,
  onConfirm,
}: StartSprintDialogProps) => {
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (sprint && open) {
      setName(sprint.name);
      setGoal(sprint.goal || '');
      setStartDate(toDateInputValue(sprint.start_date, 0));
      setEndDate(toDateInputValue(sprint.end_date, 14));
    }
  }, [sprint, open]);

  const applyDurationWeeks = (weeks: number) => {
    const base = startDate ? new Date(`${startDate}T00:00:00`) : new Date();
    base.setDate(base.getDate() + weeks * 7);
    const y = base.getFullYear();
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const day = String(base.getDate()).padStart(2, '0');
    setEndDate(`${y}-${m}-${day}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !startDate || !endDate) return;
    try {
      setIsSubmitting(true);
      await onConfirm({
        name: name.trim(),
        goal: goal.trim(),
        start_date: new Date(`${startDate}T00:00:00`).toISOString(),
        end_date: new Date(`${endDate}T23:59:59`).toISOString(),
      });
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Play className="w-4 h-4 text-emerald-500" />
            Start Sprint
          </DialogTitle>
          <DialogDescription className="text-xs">
            Set the duration and sprint goal before moving your team onto the active board.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Sprint Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Duration</Label>
              <div className="flex gap-1">
                {[1, 2, 3, 4].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => applyDurationWeeks(w)}
                    className="text-[10px] px-2 py-0.5 rounded border border-border hover:bg-secondary transition-colors"
                  >
                    {w}w
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground">Start Date</span>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground">End Date</span>
                <Input
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                  className="h-9 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Sprint Goal (optional)</Label>
            <Textarea
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="What does the team aim to achieve in this sprint?"
              className="text-xs resize-none h-20"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className={cn(secondaryBtnStyles, 'h-8 text-xs')}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !name.trim() || !startDate || !endDate}
              className={cn(primaryBtnStyles, 'h-8 text-xs gap-1.5')}
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Start Sprint
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

interface EditSprintDialogProps {
  sprint: ISprint | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (updates: {
    name: string;
    goal: string | null;
    start_date: string | null;
    end_date: string | null;
  }) => Promise<void>;
}

export const EditSprintDialog = ({
  sprint,
  open,
  onOpenChange,
  onConfirm,
}: EditSprintDialogProps) => {
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (sprint && open) {
      setName(sprint.name);
      setGoal(sprint.goal || '');
      setStartDate(sprint.start_date ? toDateInputValue(sprint.start_date) : '');
      setEndDate(sprint.end_date ? toDateInputValue(sprint.end_date) : '');
    }
  }, [sprint, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      setIsSubmitting(true);
      await onConfirm({
        name: name.trim(),
        goal: goal.trim() || null,
        start_date: startDate ? new Date(`${startDate}T00:00:00`).toISOString() : null,
        end_date: endDate ? new Date(`${endDate}T23:59:59`).toISOString() : null,
      });
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="text-base">Edit Sprint</DialogTitle>
          <DialogDescription className="text-xs">
            Update sprint details, schedule, or sprint goal.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Sprint Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="h-9 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Start Date</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">End Date</Label>
              <Input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Sprint Goal</Label>
            <Textarea
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Sprint objective..."
              className="text-xs resize-none h-20"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className={cn(secondaryBtnStyles, 'h-8 text-xs')}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className={cn(primaryBtnStyles, 'h-8 text-xs')}
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

interface CompleteSprintDialogProps {
  sprint: ISprint | null;
  completedCount: number;
  incompleteCount: number;
  plannedSprints: ISprint[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (moveTargetSprintId: string | null) => Promise<void>;
}

export const CompleteSprintDialog = ({
  sprint,
  completedCount,
  incompleteCount,
  plannedSprints,
  open,
  onOpenChange,
  onConfirm,
}: CompleteSprintDialogProps) => {
  const [targetSprintId, setTargetSprintId] = useState<string>('backlog');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTargetSprintId(plannedSprints[0]?.id || 'backlog');
    }
  }, [open, plannedSprints]);

  const handleConfirm = async () => {
    try {
      setIsSubmitting(true);
      await onConfirm(targetSprintId === 'backlog' ? null : targetSprintId);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            Complete {sprint?.name}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Review sprint completion before closing out this sprint.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-800/40 p-3">
              <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                {completedCount}
              </div>
              <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80">
                Completed issues
              </div>
            </div>
            <div className="rounded-lg border bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-800/40 p-3">
              <div className="text-lg font-bold text-amber-700 dark:text-amber-400">
                {incompleteCount}
              </div>
              <div className="text-[11px] text-amber-600/80 dark:text-amber-400/80">
                Open issues
              </div>
            </div>
          </div>

          {incompleteCount > 0 && (
            <div className="space-y-2 rounded-lg border p-3 bg-muted/30">
              <div className="flex items-center gap-1.5 text-xs font-medium">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                <span>Move {incompleteCount} incomplete issue(s) to:</span>
              </div>
              <select
                value={targetSprintId}
                onChange={(e) => setTargetSprintId(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="backlog">Backlog</option>
                {plannedSprints.map((ps) => (
                  <option key={ps.id} value={ps.id}>
                    {ps.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className={cn(secondaryBtnStyles, 'h-8 text-xs')}
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={isSubmitting}
            className={cn(primaryBtnStyles, 'h-8 text-xs gap-1.5')}
          >
            {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Complete Sprint
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
