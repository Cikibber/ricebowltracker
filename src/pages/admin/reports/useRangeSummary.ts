import { useEffect, useState } from 'react';
import { db } from '../../../firebase';
import { summarizeRange, type RangeSummary } from '../../../lib/orders';
import { errorText } from '../lib/orderMeta';

type State = { key: string; data: RangeSummary | null; error: string };

/** Server-side totals for [start, end); refetches when the range changes. */
export function useRangeSummary(start: Date, end: Date) {
  const key = `${start.getTime()}-${end.getTime()}`;
  const [state, setState] = useState<State>({ key: '', data: null, error: '' });

  useEffect(() => {
    let isCurrent = true;
    summarizeRange(db, start, end)
      .then((data) => isCurrent && setState({ key, data, error: '' }))
      .catch((err: unknown) => isCurrent && setState({ key, data: null, error: errorText(err) }));
    return () => {
      isCurrent = false;
    };
    // start/end are rebuilt every render; the key carries their value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const isLoading = state.key !== key;
  return { data: isLoading ? null : state.data, error: isLoading ? '' : state.error, isLoading };
}
