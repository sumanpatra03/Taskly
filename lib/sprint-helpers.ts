const DONE_LABELS = new Set(['done', 'completed', 'closed', 'complete']);

export function isDoneStatusLabel(label?: string | null): boolean {
  if (!label) return false;
  return DONE_LABELS.has(label.trim().toLowerCase());
}

export function getSprintStats(
  tasks: ITaskWithOptions[],
  statuses: IStatus[]
) {
  const statusMap = new Map(statuses.map((s) => [s.id, s]));
  let totalPoints = 0;
  let completedPoints = 0;
  let completedCount = 0;

  for (const task of tasks) {
    const pts = task.story_points ?? 0;
    totalPoints += pts;
    const status = task.status_id ? statusMap.get(task.status_id) : undefined;
    if (isDoneStatusLabel(status?.label)) {
      completedCount += 1;
      completedPoints += pts;
    }
  }

  return {
    totalCount: tasks.length,
    completedCount,
    incompleteCount: tasks.length - completedCount,
    totalPoints,
    completedPoints,
  };
}

export function formatSprintDateRange(
  start?: string | null,
  end?: string | null
): string | null {
  if (!start && !end) return null;
  const fmt = (val: string) =>
    new Date(val).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  if (start && end) return `${fmt(start)} – ${fmt(end)}`;
  if (start) return `Starts ${fmt(start)}`;
  return `Ends ${fmt(end!)}`;
}
