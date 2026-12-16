import { PageLoader } from '@/components/PageLoader';

export default function ProjectBoardLoading() {
  return (
    <div className="w-full px-2 h-[calc(100vh-65px)]">
      <div className="w-full flex justify-between items-center bg-white dark:bg-gray-950 border py-3 px-8 h-[60px]">
        <div className="flex items-center gap-4">
          <div className="h-6 w-40 rounded-md bg-muted animate-pulse" />
          <div className="h-7 w-36 rounded-lg bg-muted/70 animate-pulse" />
        </div>
        <div className="h-6 w-24 rounded-md bg-muted/60 animate-pulse" />
      </div>
      <div className="h-[calc(100vh-140px)] flex items-center justify-center">
        <PageLoader label="Loading project board..." />
      </div>
    </div>
  );
}
