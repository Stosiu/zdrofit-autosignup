import { describe, it, expect } from 'vitest';
import { statusColor, pad, formatDateLabel } from './class-display.js';

describe('statusColor', () => {
  it('returns a function for each known status', () => {
    for (const status of ['Bookable', 'Awaitable', 'FullBooked', 'Unavailable']) {
      const fn = statusColor(status);
      expect(typeof fn).toBe('function');
      expect(typeof fn('test')).toBe('string');
    }
  });

  it('returns a function for unknown status', () => {
    const fn = statusColor('SomethingNew');
    expect(typeof fn).toBe('function');
    expect(typeof fn('test')).toBe('string');
  });
});

describe('pad', () => {
  it('pads shorter strings with spaces', () => {
    expect(pad('hi', 5)).toBe('hi   ');
  });

  it('truncates longer strings', () => {
    expect(pad('hello world', 5)).toBe('hello');
  });

  it('returns exact string when length matches', () => {
    expect(pad('abc', 3)).toBe('abc');
  });
});

describe('formatDateLabel', () => {
  it('formats a date with weekday and day/month', () => {
    const label = formatDateLabel(new Date('2026-03-02T12:00:00'));
    expect(label).toMatch(/\w{3} \d{2} \w{3}/);
  });
});
