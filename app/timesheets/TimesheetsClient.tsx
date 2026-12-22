'use client';

import React, { useMemo, useState } from 'react';
import { Clock, Loader2, Plus, Trash2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useTimeSheetsQueries } from '@/hooks/usePmsQueries';
import { projects as projectsUtils } from '@/utils/projects';
import { tasks as tasksUtils } from '@/utils/tasks';
import {
  WORKING_HOURS_END,
  WORKING_HOURS_START,
  computeDurationMinutes,
  formatMinutes,
  isMissingSchemaError,
  toDateInputValue,
} from '@/lib/pms-helpers';
import { PageLoader } from '@/components/PageLoader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { successBtnStyles } from '@/app/commonStyles';
import { cn } from '@/lib/utils';

export const TimesheetsClient = () => {
  const { user, isLoading: isLoadingUser } = useCurrentUser();
  const { toast } = useToast();

  const {
    myTimeSheets,
    isLoadingMyTimeSheets,
    createTimeSheet,
    isCreatingTimeSheet,
    deleteTimeSheet,
  } = useTimeSheetsQueries({ userId: user?.id });

  const { data: userProjects = [] } = useQuery({
    queryKey: ['user-projects-for-timesheet', user?.id],
    queryFn: () => projectsUtils.getUserProjects(user?.id || ''),
    enabled: !!user?.id,
  });

  const [date, setDate] = useState(() => toDateInputValue(new Date()));
  const [isHoliday, setIsHoliday] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [fromTime, setFromTime] = useState('10:00');
  const [toTime, setToTime] = useState('13:00');
  const [note, setNote] = useState('');
  const [monthFilter, setMonthFilter] = useState(() =>
    toDateInputValue(new Date()).slice(0, 7)
  );

  const { data: selectedProjectTasks = [] } = useQuery({
    queryKey: ['timesheet-project-tasks', projectId],
    queryFn: () => tasksUtils.board.getProjectTasks(projectId),
    enabled: !!projectId && !isHoliday,
  });

  const previewMinutes = isHoliday
    ? 0
    : computeDurationMinutes(fromTime, toTime);

  const filteredEntries = useMemo(() => {
    return myTimeSheets.filter(
      (e) => !monthFilter || e.date.startsWith(monthFilter)
    );
  }, [myTimeSheets, monthFilter]);

  const totalMonthMinutes = useMemo(
    () =>
      filteredEntries.reduce(
        (sum, e) => sum + (e.is_holiday ? 0 : e.duration_minutes || 0),
        0
      ),
    [filteredEntries]
  );

  const holidayDays = useMemo(
    () => filteredEntries.filter((e) => e.is_holiday).length,
    [filteredEntries]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    if (!isHoliday && previewMinutes <= 0) {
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
        project_id: isHoliday ? null : projectId || null,
        task_id: isHoliday ? null : taskId || null,
        date,
        is_holiday: isHoliday,
        from_time: isHoliday ? null : fromTime,
        to_time: isHoliday ? null : toTime,
        note: note.trim(),
      });
      setNote('');
      setTaskId('');
      setIsHoliday(false);
      toast({
        title: isHoliday
          ? 'Holiday logged'
          : `Logged ${formatMinutes(previewMinutes)}`,
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to save entry',
        description: isMissingSchemaError(err)
          ? 'Run supabase_pms_features_migration.sql in Supabase first.'
          : undefined,
      });
    }
  };

  if (isLoadingUser || isLoadingMyTimeSheets) {
    return <PageLoader label="Loading your time sheets..." />;
  }

  return (
    <div className="container max-w-6xl py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Clock className="w-6 h-6 text-primary" />
            Time Sheets
          </h1>
          <p className="text-sm text-muted-foreground">
            Log daily work in 24-hour format (working window {WORKING_HOURS_START}:00–{WORKING_HOURS_END}:00). Entries automatically roll up into each task&apos;s total logged time.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-xs">
            Month Total: {formatMinutes(totalMonthMinutes)}
          </Badge>
          {holidayDays > 0 && (
            <Badge variant="outline" className="text-xs">
              Holidays: {holidayDays}
            </Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Entry Form */}
        <Card className="lg:col-span-4 h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4" />
              New Time Entry
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Date *</Label>
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <Checkbox
                  checked={isHoliday}
                  onCheckedChange={(c) => setIsHoliday(!!c)}
                />
                <span>Holiday / Leave (skips project, task & times)</span>
              </label>

              {!isHoliday && (
                <>
                  <div className="space-y-1">
                    <Label className="text-xs">Project</Label>
                    <select
                      value={projectId}
                      onChange={(e) => {
                        setProjectId(e.target.value);
                        setTaskId('');
                      }}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="">Select project...</option>
                      {userProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Task (optional)</Label>
                    <select
                      value={taskId}
                      onChange={(e) => setTaskId(e.target.value)}
                      disabled={!projectId}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs disabled:opacity-50"
                    >
                      <option value="">General project work</option>
                      {selectedProjectTasks.map((t: any) => (
                        <option key={t.id} value={t.id}>
                          {t.issue_key ? `[${t.issue_key}] ` : ''}
                          {t.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">From (24h)</Label>
                      <Input
                        type="time"
                        value={fromTime}
                        onChange={(e) => setFromTime(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">To (24h)</Label>
                      <Input
                        type="time"
                        value={toTime}
                        onChange={(e) => setToTime(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Duration: <strong>{formatMinutes(previewMinutes)}</strong>
                  </p>
                </>
              )}

              <div className="space-y-1">
                <Label className="text-xs">Note</Label>
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Summary of work done..."
                  className="min-h-[60px] text-xs"
                />
              </div>

              <Button
                type="submit"
                disabled={
                  isCreatingTimeSheet || (!isHoliday && previewMinutes <= 0)
                }
                className={cn(successBtnStyles, 'w-full')}
              >
                {isCreatingTimeSheet && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                Save Entry
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Entries Table */}
        <Card className="lg:col-span-8">
          <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm">Your Entries</CardTitle>
            <Input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="h-8 w-40 text-xs"
            />
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Project</th>
                  <th className="px-3 py-2.5">Task</th>
                  <th className="px-3 py-2.5">Time</th>
                  <th className="px-3 py-2.5">Duration</th>
                  <th className="px-3 py-2.5 w-10" />
                </tr>
              </thead>
              <tbody>
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-12 text-center text-muted-foreground italic"
                    >
                      No time entries for this month.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry) => (
                    <tr
                      key={entry.id}
                      className="border-b last:border-b-0 hover:bg-muted/30"
                    >
                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        {entry.date}
                      </td>
                      <td className="px-3 py-2.5">
                        {entry.is_holiday ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300"
                          >
                            Holiday
                          </Badge>
                        ) : (
                          entry.project?.name || '—'
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {entry.is_holiday
                          ? entry.note || 'Leave / Holiday'
                          : entry.task
                            ? `${entry.task.issue_key ? `${entry.task.issue_key} ` : ''}${entry.task.title}`
                            : entry.note || 'General'}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        {entry.is_holiday
                          ? '—'
                          : `${entry.from_time || '?'}–${entry.to_time || '?'}`}
                      </td>
                      <td className="px-3 py-2.5 font-semibold">
                        {entry.is_holiday
                          ? '—'
                          : formatMinutes(entry.duration_minutes)}
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => deleteTimeSheet(entry.id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
