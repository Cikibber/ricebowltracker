import type { ReactNode } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Stack } from '@astryxdesign/core/Stack';

interface Props {
  isLoading: boolean;
  error: Error | null | string;
  isEmpty: boolean;
  emptyTitle: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  /** Rows in the loading skeleton, shaped like the list that is coming. */
  skeletonRows?: number;
  children: ReactNode;
}

/** One place for the four states every data region owes: loading, error, empty, full. */
export function DataRegion({
  isLoading, error, isEmpty, emptyTitle, emptyDescription, emptyAction, skeletonRows = 4, children,
}: Props) {
  if (isLoading) {
    return (
      <Stack gap={2} aria-busy="true" aria-label="Loading">
        {Array.from({ length: skeletonRows }, (_, i) => (
          <Skeleton key={i} index={i} height="3rem" radius="none" />
        ))}
      </Stack>
    );
  }
  if (error) {
    const message = typeof error === 'string' ? error : error.message;
    return <Banner status="error" title="Could not load data" description={`${message} Reload the page to retry.`} />;
  }
  if (isEmpty) return <EmptyState title={emptyTitle} description={emptyDescription} actions={emptyAction} isCompact />;
  return <>{children}</>;
}
