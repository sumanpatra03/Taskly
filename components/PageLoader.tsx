import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PageLoaderProps {
  label?: string;
  fullScreen?: boolean;
  className?: string;
}

export const PageLoader = ({
  label = 'Loading...',
  fullScreen = false,
  className,
}: PageLoaderProps) => {
  return (
    <div
      className={cn(
        'w-full flex flex-col items-center justify-center gap-3 text-muted-foreground',
        fullScreen ? 'min-h-[calc(100vh-80px)]' : 'py-16',
        className
      )}
    >
      <div className="relative flex items-center justify-center">
        <div className="h-10 w-10 rounded-full border-2 border-primary/20" />
        <Loader2 className="h-10 w-10 animate-spin text-primary absolute" />
      </div>
      {label && (
        <p className="text-xs font-medium tracking-wide text-muted-foreground animate-pulse">
          {label}
        </p>
      )}
    </div>
  );
};
