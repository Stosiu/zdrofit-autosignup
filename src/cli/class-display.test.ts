import { describe, it, expect } from 'vitest';
import { statusColor, pad, formatClassTime, formatClassRow, formatDateLabel, formatClassChoice, printClassTable } from './class-display.js';
import type { ClassItem } from '~/core/types.js';

function makeClass(overrides: Partial<ClassItem> = {}): ClassItem {
  return {
    Id: 1,
    Status: 'Bookable',
    StatusReason: null,
    Name: 'Yoga',
    StartTime: '2026-03-02T10:00:00',
    Duration: '00:45:00',
    BookingIndicator: { Indicator: 0, Available: 5, Limit: 20 },
    Trainer: 'John',
    Users: [],
    HasRelatives: false,
    AllowBookSeatNumber: false,
    IsClassAvailableOnline: true,
    ...overrides,
  };
}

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

describe('formatClassTime', () => {
  it('formats a start time with weekday, date, and time', () => {
    const result = formatClassTime('2026-03-02T10:00:00');
    expect(result).toMatch(/\w{3} \d{2} \w{3} \d{2}:\d{2}/);
  });
});

describe('formatClassRow', () => {
  it('includes class name, status, and spots', () => {
    const row = formatClassRow(makeClass());
    expect(row).toContain('Yoga');
    expect(row).toContain('5/20');
  });
});

describe('formatDateLabel', () => {
  it('formats a date with weekday and day/month', () => {
    const label = formatDateLabel(new Date('2026-03-02T12:00:00'));
    expect(label).toMatch(/\w{3} \d{2} \w{3}/);
  });
});

describe('formatClassChoice', () => {
  it('includes name, time, status, and spots', () => {
    const result = formatClassChoice(makeClass());
    expect(result).toContain('Yoga');
    expect(result).toContain('5/20');
  });
});

describe('printClassTable', () => {
  it('prints "No classes found." for empty array', () => {
    const logs: string[] = [];
    const orig = console.log;
    console.log = (msg: string) => logs.push(msg);
    printClassTable([]);
    console.log = orig;
    expect(logs).toEqual(['No classes found.']);
  });

  it('prints header and rows for non-empty array', () => {
    const logs: string[] = [];
    const orig = console.log;
    console.log = (msg: string) => logs.push(msg);
    printClassTable([makeClass()]);
    console.log = orig;
    expect(logs.length).toBe(4); // header, divider, row, total
    expect(logs[3]).toContain('1 classes total');
  });
});
