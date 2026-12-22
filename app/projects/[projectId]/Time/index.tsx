'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useTimeSheetsQueries } from '@/hooks/usePmsQueries';
import { useProjectQueries } from '@/hooks/useProjectQueries';
import { useProjectOwner } from '@/hooks/useProjectOwner';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { isDoneStatusLabel } from '@/lib/sprint-helpers';
import {
  WORKING_HOURS_END,
  WORKING_HOURS_START,
  computeDurationMinutes,
  formatMinutes,
  getOverlapCellColor,
  getWeekDates,
  isMissingSchemaError,
  toDateInputValue,
} from '@/lib/pms-helpers';
import { PageLoader } from '@/components/PageLoader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { secondaryBtnStyles, successBtnStyles } from '@/app/commonStyles';
import { cn } from '@/lib/utils';

interface TimeTeamViewProps {
  projectId: string;
  statuses: IStatus[];
}

export const TimeTeamView = ({ projectId, statuses }: TimeTeamViewProps) => {
  const { user } = useCurrentUser();
  const { owner } = useProjectOwner(projectId);
  const { toast } = useToast();
  const { projectTasks = [], members = [] } = useProjectQueries(projectId);
  const {
    projectTimeSheets,
    isLoadingProjectTimeSheets,
    createTimeSheet,
    isCreatingTimeSheet,
    deleteTimeSheet,
  } = useTimeSheetsQueries({ projectId });

  const allMembers = useMemo(() => {
    if (!owner) return members;
    return members.some((m) => m.id === owner.id) ? members : [owner, ...members];
  }, [members, owner]);

  const statusMap = useMemo(
    () => new Map(statuses.map((s) => [s.id, s])),
    [statuses]
  );

  // Filters & Calendar state
  const [userFilter, setUserFilter] = useState<string>('all');
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);

  // Add Entry Modal
  const [showLogModal, setShowLogModal] = useState(false);
  const [date, setDate] = useState(() => toDateInputValue(new Date()));
  const [isHoliday, setIsHoliday] = useState(false);
  const [taskId, setTaskId] = useState('');
  const [fromTime, setFromTime] = useState('10:00');
  const [toTime, setToTime] = useState('13:00');
  const [note, setNote] = useState('');

  const previewDuration = isHoliday
    ? 0
    : computeDurationMinutes(fromTime, toTime);

  const filteredSheets = useMemo(() => {
    return projectTimeSheets.filter(
      (entry) => userFilter === 'all' || entry.user_id === userFilter
    );
  }, [projectTimeSheets, userFilter]);

  const totalLoggedMinutes = useMemo(
    () =>
      filteredSheets.reduce(
        (sum, e) => sum + (e.is_holiday ? 0 : e.duration_minutes || 0),
        0
      ),
    [filteredSheets]
  );

  // Per-member daily hours for Week Calendar
  const calendarByUserDate = useMemo(() => {
    const map = new Map<string, ITimeSheet[]>();
    for (const entry of projectTimeSheets) {
      const key = `${entry.user_id}__${entry.date}`;
      const list = map.get(key) || [];
      list.push(entry);
      map.set(key, list);
    }
    return map;
  }, [projectTimeSheets]);

  // Workload Overlap Matrix: open tasks active on each day of the current week
  const workloadMatrix = useMemo(() => {
    return allMembers.map((member) => {
      const openTasks = projectTasks.filter((t) => {
        const st = t.status_id ? statusMap.get(t.status_id) : undefined;
        if (isDoneStatusLabel(st?.label)) return false;
        return t.assignees?.some((a: any) => a.id === member.id);
      });

      const countsByDay = weekDates.map((day) => {
        const dayStart = new Date(day);
        dayStart.setHours(0, 0, 0, 0);
        return openTasks.filter((t) => {
          if (!t.startDate && !t.endDate) return true;
          const s = t.startDate ? new Date(t.startDate) : dayStart;
          const e = t.endDate ? new Date(t.endDate) : dayStart;
          s.setHours(0, 0, 0, 0);
          e.setHours(23, 59, 59, 999);
          return dayStart >= s && dayStart <= e;
        }).length;
      });

      const peak = Math.max(0, ...countsByDay);
      return {
        member,
        openCount: openTasks.length,
        countsByDay,
        peak,
      };
    });
  }, [allMembers, projectTasks, statusMap, weekDates]);

  const handleLogEntry = async () => {
    if (!user?.id) return;
    if (!isHoliday && previewDuration <= 0) {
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
        project_id: isHoliday ? null : projectId,
        task_id: isHoliday ? null : taskId || null,
        date,
        is_holiday: isHoliday,
        from_time: isHoliday ? null : fromTime,
        to_time: isHoliday ? null : toTime,
        note: note.trim(),
      });
      setShowLogModal(false);
      setIsHoliday(false);
      setTaskId('');
      setNote('');
      toast({
        title: isHoliday
          ? 'Holiday logged'
          : `Logged ${formatMinutes(previewDuration)}`,
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to log time',
        description: isMissingSchemaError(err)
          ? 'Run supabase_pms_features_migration.sql in Supabase first.'
          : undefined,
      });
    }
  };

  const shiftWeek = (deltaDays: number) => {
    setAnchorDate((prev) => {
      const next = new Date(prev);
      next.setDate(prev.getDate() + deltaDays);
      return next;
    });
  };

  if (isLoadingProjectTimeSheets) {
    return <PageLoader label="Loading time sheets & team schedule..." />;
  }

  return (
    <div className="py-4 px-2 sm:px-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            Time Sheets, Calendar & Workload
          </h2>
          <p className="text-xs text-muted-foreground">
            Log daily work hours (24h format, working hours {WORKING_HOURS_START}:00–{WORKING_HOURS_END}:00), view the weekly team calendar, and spot overloaded assignees.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setShowLogModal(true)}
          className={cn(successBtnStyles, 'h-8 text-xs gap-1.5')}
        >
          <Plus className="w-3.5 h-3.5" />
          Log Time
        </Button>
      </div>

      <Tabs defaultValue="timesheets">
        <TabsList>
          <TabsTrigger value="timesheets" className="text-xs gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Time Sheets ({filteredSheets.length})
          </TabsTrigger>
          <TabsTrigger value="calendar" className="text-xs gap-1.5">
            <CalendarDays className="w-3.5 h-3.5" />
            Team Calendar
          </TabsTrigger>
          <TabsTrigger value="workload" className="text-xs gap-1.5">
            <Users className="w-3.5 h-3.5" />
            Workload
          </TabsTrigger>
        </TabsList>

        {/* Time Sheets Table */}
        <TabsContent value="timesheets" className="space-y-3 mt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="all">All Members</option>
              {allMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <Badge variant="secondary" className="text-xs">
              Total Logged: {formatMinutes(totalLoggedMinutes)}
            </Badge>
          </div>

          <div className="rounded-xl border bg-white dark:bg-gray-950 overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Member</th>
                  <th className="px-3 py-2.5">Task</th>
                  <th className="px-3 py-2.5">Window</th>
                  <th className="px-3 py-2.5">Duration</th>
                  <th className="px-3 py-2.5">Note</th>
                  <th className="px-3 py-2.5 w-10" />
                </tr>
              </thead>
              <tbody>
                {filteredSheets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-muted-foreground italic"
                    >
                      No time entries logged yet.
                    </td>
                  </tr>
                ) : (
                  filteredSheets.map((entry) => (
                    <tr
                      key={entry.id}
                      className="border-b last:border-b-0 hover:bg-muted/30"
                    >
                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        {entry.date}
                      </td>
                      <td className="px-3 py-2.5 font-medium">
                        {entry.user?.name || 'Member'}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {entry.is_holiday ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300"
                          >
                            Holiday
                          </Badge>
                        ) : entry.task ? (
                          <span>
                            {entry.task.issue_key && (
                              <span className="font-mono mr-1">
                                {entry.task.issue_key}
                              </span>
                            )}
                            {entry.task.title}
                          </span>
                        ) : (
                          'General project work'
                        )}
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
                      <td className="px-3 py-2.5 text-muted-foreground max-w-xs truncate">
                        {entry.note || '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        {entry.user_id === user?.id && (
                          <button
                            type="button"
                            onClick={() => deleteTimeSheet(entry.id)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* Week Calendar View */}
        <TabsContent value="calendar" className="space-y-3 mt-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Button
                size="icon"
                variant="outline"
                className="h-7 w-7"
                onClick={() => shiftWeek(-7)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => setAnchorDate(new Date())}
              >
                This Week
              </Button>
              <Button
                size="icon"
                variant="outline"
                className="h-7 w-7"
                onClick={() => shiftWeek(7)}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
            <span className="text-xs text-muted-foreground font-medium">
              {weekDates[0].toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })}{' '}
              –{' '}
              {weekDates[6].toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
          </div>

          <div className="rounded-xl border bg-white dark:bg-gray-950 overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-semibold text-muted-foreground">
                  <th className="px-3 py-2.5 min-w-[140px]">Member</th>
                  {weekDates.map((d) => (
                    <th key={d.toISOString()} className="px-2 py-2.5 text-center min-w-[100px]">
                      {d.toLocaleDateString(undefined, {
                        weekday: 'short',
                        day: 'numeric',
                      })}
                    </th>
                  ))}
                  <th className="px-3 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {allMembers.map((member) => {
                  let weekTotal = 0;
                  return (
                    <tr key={member.id} className="border-b last:border-b-0">
                      <td className="px-3 py-2.5 font-medium">{member.name}</td>
                      {weekDates.map((d) => {
                        const dateKey = toDateInputValue(d);
                        const entries =
                          calendarByUserDate.get(`${member.id}__${dateKey}`) ||
                          [];
                        const holiday = entries.some((e) => e.is_holiday);
                        const mins = entries.reduce(
                          (s, e) => s + (e.is_holiday ? 0 : e.duration_minutes),
                          0
                        );
                        weekTotal += mins;
                        return (
                          <td
                            key={dateKey}
                            className={cn(
                              'px-2 py-2 text-center align-top border-l border-border/40',
                              holiday && 'bg-amber-50/70 dark:bg-amber-950/30'
                            )}
                          >
                            {holiday ? (
                              <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                Holiday
                              </span>
                            ) : mins > 0 ? (
                              <div className="space-y-0.5">
                                <span className="inline-block px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold text-[10px]">
                                  {formatMinutes(mins)}
                                </span>
                                <div className="text-[9px] text-muted-foreground">
                                  {entries
                                    .slice(0, 2)
                                    .map((e) => `${e.from_time || ''}–${e.to_time || ''}`)
                                    .join(', ')}
                                </div>
                              </div>
                            ) : (
                              <span className="text-muted-foreground/40">—</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2.5 text-right font-semibold border-l border-border/40">
                        {formatMinutes(weekTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* Workload Overlap Matrix */}
        <TabsContent value="workload" className="space-y-3 mt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-muted-foreground">
              Concurrent open tasks per member across the selected week.
            </p>
            <div className="flex items-center gap-2 text-[10px]">
              <span className="px-2 py-0.5 rounded border bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300">
                1 task
              </span>
              <span className="px-2 py-0.5 rounded border bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300">
                2 tasks
              </span>
              <span className="px-2 py-0.5 rounded border bg-red-100 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300">
                3+ overlap
              </span>
            </div>
          </div>

          <div className="rounded-xl border bg-white dark:bg-gray-950 overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-semibold text-muted-foreground">
                  <th className="px-3 py-2.5 min-w-[140px]">Member</th>
                  <th className="px-2 py-2.5 text-center">Open Tasks</th>
                  {weekDates.map((d) => (
                    <th key={d.toISOString()} className="px-2 py-2.5 text-center min-w-[72px]">
                      {d.toLocaleDateString(undefined, {
                        weekday: 'short',
                        day: 'numeric',
                      })}
                    </th>
                  ))}
                  <th className="px-3 py-2.5 text-center">Peak</th>
                </tr>
              </thead>
              <tbody>
                {workloadMatrix.map(({ member, openCount, countsByDay, peak }) => (
                  <tr key={member.id} className="border-b last:border-b-0">
                    <td className="px-3 py-2.5 font-medium">{member.name}</td>
                    <td className="px-2 py-2.5 text-center font-semibold">
                      {openCount}
                    </td>
                    {countsByDay.map((count, i) => (
                      <td key={i} className="px-1.5 py-1.5 text-center">
                        <span
                          className={cn(
                            'inline-flex items-center justify-center w-9 h-7 rounded border text-[11px] font-semibold',
                            getOverlapCellColor(count)
                          )}
                        >
                          {count}
                        </span>
                      </td>
                    ))}
                    <td className="px-3 py-2.5 text-center">
                      <Badge
                        variant="outline"
                        className={cn('text-[10px]', getOverlapCellColor(peak))}
                      >
                        {peak}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Log Time Dialog */}
      <Dialog open={showLogModal} onOpenChange={setShowLogModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Time Entry</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Date *</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <Checkbox
                checked={isHoliday}
                onCheckedChange={(c) => setIsHoliday(!!c)}
              />
              <span>Mark as Holiday / Leave (skips task & time fields)</span>
            </label>

            {!isHoliday && (
              <>
                <div className="space-y-1">
                  <Label className="text-xs">Task (optional)</Label>
                  <select
                    value={taskId}
                    onChange={(e) => setTaskId(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="">General project work</option>
                    {projectTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.issue_key ? `[${t.issue_key}] ` : ''}
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">From Time (24h)</Label>
                    <Input
                      type="time"
                      value={fromTime}
                      onChange={(e) => setFromTime(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">To Time (24h)</Label>
                    <Input
                      type="time"
                      value={toTime}
                      onChange={(e) => setToTime(e.target.value)}
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Calculated duration:{' '}
                  <strong>{formatMinutes(previewDuration)}</strong>
                </p>
              </>
            )}

            <div className="space-y-1">
              <Label className="text-xs">Note</Label>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Summary of work completed..."
                className="min-h-[60px] text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                className={secondaryBtnStyles}
                onClick={() => setShowLogModal(false)}
              >
                Cancel
              </Button>
              <Button
                className={successBtnStyles}
                disabled={isCreatingTimeSheet || (!isHoliday && previewDuration <= 0)}
                onClick={handleLogEntry}
              >
                {isCreatingTimeSheet && (
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                )}
                Save Entry
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {allMembers.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="py-6 text-center text-xs text-muted-foreground">
            Invite team members in Project Settings → Manage Access to track shared workload.
          </CardContent>
        </Card>
      )}
    </div>
  );
};
