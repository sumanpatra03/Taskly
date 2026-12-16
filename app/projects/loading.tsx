import { PageLoader } from '@/components/PageLoader';

export default function ProjectsLoading() {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="space-y-2 pb-3 border-b border-slate-200/60 dark:border-slate-800/60">
        <div className="h-7 w-56 rounded-md bg-muted animate-pulse" />
        <div className="h-4 w-80 max-w-full rounded-md bg-muted/70 animate-pulse" />
      </div>

      <div className="flex flex-col lg:flex-row gap-8 items-start">
        <div className="w-full lg:w-72 shrink-0 h-72 rounded-2xl border bg-muted/30 animate-pulse" />
        <div className="flex-1 w-full rounded-2xl border bg-muted/20 p-6">
          <PageLoader label="Loading your workspaces..." />
        </div>
      </div>
    </div>
  );
}
