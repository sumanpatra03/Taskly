import { isDoneStatusLabel } from './sprint-helpers';

export const WORKING_HOURS_START = 10; // 10:00
export const WORKING_HOURS_END = 19; // 19:00

export const API_METHOD_STYLES: Record<ApiMethod, string> = {
  GET: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  POST: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  PUT: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  PATCH: 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800',
  DELETE: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
};

export const TEST_CASE_STATUS_META: Record<
  TestCaseStatus,
  { label: string; className: string }
> = {
  not_tested: {
    label: 'Not Tested',
    className:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700',
  },
  passed: {
    label: 'Passed',
    className:
      'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  failed: {
    label: 'Failed',
    className:
      'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
  },
  blocked: {
    label: 'Blocked',
    className:
      'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
};

export const TEST_CASE_PRIORITY_META: Record<
  TestCasePriority,
  { label: string; className: string }
> = {
  high: {
    label: 'High',
    className:
      'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
  },
  medium: {
    label: 'Medium',
    className:
      'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  low: {
    label: 'Low',
    className:
      'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
};

export const REVIEW_STATUS_META: Record<
  ReviewStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Pending',
    className:
      'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  approved: {
    label: 'Approved',
    className:
      'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  changes_requested: {
    label: 'Changes Requested',
    className:
      'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
  },
  rejected: {
    label: 'Rejected',
    className:
      'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
  },
};

export function isTaskOverdue(
  endDate?: Date | string | null,
  statusLabel?: string | null
): boolean {
  if (!endDate) return false;
  if (isDoneStatusLabel(statusLabel)) return false;
  const due = new Date(endDate);
  if (Number.isNaN(due.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return due < today;
}

const BUG_PROMOTION_PATTERNS = [
  'testing failed',
  'test failed',
  'qa failed',
  'failed testing',
  'bug fix',
];

export function shouldPromoteToBug(statusLabel?: string | null): boolean {
  if (!statusLabel) return false;
  const normalized = statusLabel.trim().toLowerCase();
  return BUG_PROMOTION_PATTERNS.some((p) => normalized.includes(p));
}

export function timeToMinutes(timeStr?: string | null): number | null {
  if (!timeStr) return null;
  const parts = timeStr.trim().split(':');
  if (parts.length < 2) return null;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return hours * 60 + minutes;
}

export function computeDurationMinutes(
  fromTime?: string | null,
  toTime?: string | null
): number {
  const from = timeToMinutes(fromTime);
  const to = timeToMinutes(toTime);
  if (from === null || to === null || to <= from) return 0;
  return to - from;
}

export function formatMinutes(totalMinutes?: number | null): string {
  const mins = Math.max(0, Math.round(totalMinutes || 0));
  if (mins === 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatShortDate(val?: Date | string | null): string {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function toDateInputValue(val?: Date | string | null): string {
  if (!val) return '';
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPerUserTimeBreakdown(
  entries: ITimeSheet[]
): { userId: string; name: string; minutes: number }[] {
  const map = new Map<string, { userId: string; name: string; minutes: number }>();
  for (const e of entries) {
    if (e.is_holiday || !e.duration_minutes) continue;
    const key = e.user_id;
    const prev = map.get(key);
    if (prev) {
      prev.minutes += e.duration_minutes;
    } else {
      map.set(key, {
        userId: key,
        name: e.user?.name || e.user?.email || 'Member',
        minutes: e.duration_minutes,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.minutes - a.minutes);
}

export function getWeekDates(anchorDate: Date): Date[] {
  const d = new Date(anchorDate);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMonday);
  return Array.from({ length: 7 }, (_, i) => {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    return cur;
  });
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function getOverlapCellColor(count: number): string {
  if (count <= 0) return 'bg-muted/30 text-muted-foreground';
  if (count === 1)
    return 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
  if (count === 2)
    return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
  return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800';
}

export function isMissingSchemaError(error: any): boolean {
  const code = error?.code || '';
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the')
  );
}
