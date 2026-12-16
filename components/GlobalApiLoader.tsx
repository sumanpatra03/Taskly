'use client';

import { useIsFetching, useIsMutating } from '@tanstack/react-query';

export const GlobalApiLoader = () => {
  const isFetching = useIsFetching();
  const isMutating = useIsMutating();
  const isActive = isFetching > 0 || isMutating > 0;

  if (!isActive) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[100] h-0.5 bg-primary/20 overflow-hidden pointer-events-none"
      aria-label="Loading"
      role="progressbar"
    >
      <div className="h-full w-1/3 bg-primary animate-[loading-bar_1s_ease-in-out_infinite] rounded-full" />
    </div>
  );
};
