import { describe, it, expect } from 'vitest';
import { formatCountdown, sleep, getWarsawOpeningTimeUTC } from './time.js';

describe('formatCountdown', () => {
  it('formats seconds only', () => {
    expect(formatCountdown(5000)).toBe('5s');
  });

  it('formats minutes and seconds', () => {
    expect(formatCountdown(125000)).toBe('2m 5s');
  });

  it('rounds up partial seconds', () => {
    expect(formatCountdown(1500)).toBe('2s');
  });

  it('handles exact minute boundary', () => {
    expect(formatCountdown(60000)).toBe('1m 0s');
  });

  it('handles zero', () => {
    expect(formatCountdown(0)).toBe('0s');
  });

  it('handles sub-second', () => {
    expect(formatCountdown(100)).toBe('1s');
  });
});

describe('sleep', () => {
  it('resolves after specified duration', async () => {
    const start = Date.now();
    await sleep(50);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });
});

describe('getWarsawOpeningTimeUTC', () => {
  it('returns a Date object', () => {
    const result = getWarsawOpeningTimeUTC(6);
    expect(result).toBeInstanceOf(Date);
  });

  it('uses the provided date for calculation', () => {
    const targetDate = new Date('2026-03-15T10:00:00Z');
    const result = getWarsawOpeningTimeUTC(6, targetDate);
    expect(result.getTime()).toBeLessThan(targetDate.getTime());
  });

  it('returns different times for different open hours', () => {
    const date = new Date('2026-03-15T10:00:00Z');
    const early = getWarsawOpeningTimeUTC(6, date);
    const late = getWarsawOpeningTimeUTC(10, date);
    expect(late.getTime()).toBeGreaterThan(early.getTime());
  });

  it('opening time difference matches hour difference', () => {
    const date = new Date('2026-03-15T10:00:00Z');
    const hour6 = getWarsawOpeningTimeUTC(6, date);
    const hour8 = getWarsawOpeningTimeUTC(8, date);
    const diffHours = (hour8.getTime() - hour6.getTime()) / (1000 * 60 * 60);
    expect(diffHours).toBe(2);
  });
});
