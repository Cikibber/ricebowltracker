import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useJakartaDay } from './useJakartaDay';

afterEach(() => vi.useRealTimers());

it('rolls over at Jakarta midnight (17:00 UTC)', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-11T16:59:30Z')); // 23:59:30 WIB
  const { result } = renderHook(() => useJakartaDay());
  expect(result.current).toBe('2026-12-11');
  act(() => vi.advanceTimersByTime(60_000));
  expect(result.current).toBe('2026-12-12');
});
