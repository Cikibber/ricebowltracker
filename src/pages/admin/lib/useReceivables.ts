import { useCallback, useEffect, useState } from 'react';
import { db } from '../../../firebase';
import { fetchReceivables, type Receivables } from '../../../lib/orders';
import { errorText } from './orderMeta';

/** All-time money owed; call refresh() after any payment change. */
export function useReceivables() {
  const [data, setData] = useState<Receivables | null>(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    fetchReceivables(db)
      .then((r) => {
        if (!isCurrent) return;
        setData(r);
        setError('');
      })
      .catch((err: unknown) => isCurrent && setError(errorText(err)));
    return () => {
      isCurrent = false;
    };
  }, [tick]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, refresh };
}
