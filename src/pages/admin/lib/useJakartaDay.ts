import { useEffect, useState } from 'react';
import { dayKey } from '../../../shared/orderId';

const CHECK_MS = 60_000;

/** The current Jakarta day (YYYY-MM-DD); changes at midnight so "today" views roll over. */
export function useJakartaDay(): string {
  const [day, setDay] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const id = setInterval(() => setDay(dayKey(new Date())), CHECK_MS);
    return () => clearInterval(id);
  }, []);
  return day;
}
