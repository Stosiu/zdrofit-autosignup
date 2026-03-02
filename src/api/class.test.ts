import { describe, it, expect } from 'vitest';
import { isClassBookable, flattenClasses } from './class.js';
import type { ClassItem, WeeklyClassesResponse } from './types.js';

function makeClass(overrides: Partial<ClassItem> = {}): ClassItem {
  return {
    Id: 1000,
    Status: 'Bookable',
    StatusReason: null,
    Name: 'Intro Reformer',
    StartTime: '2026-03-03T10:00:00',
    Duration: 'PT55M',
    BookingIndicator: { Indicator: 4, Limit: 14, Available: 10 },
    Trainer: 'Test Trainer',
    Users: [],
    HasRelatives: false,
    AllowBookSeatNumber: false,
    IsClassAvailableOnline: false,
    ...overrides,
  };
}

function wrapClasses(classes: ClassItem[]): WeeklyClassesResponse {
  return {
    CalendarData: [{
      ZoneName: 'Test Zone',
      ClassesPerHour: [{
        Hour: '1900-01-01T10:00:00',
        ClassesPerDay: [classes],
      }],
    }],
  };
}

describe('flattenClasses', () => {
  it('flattens nested calendar structure into sorted array', () => {
    const data = wrapClasses([
      makeClass({ Id: 3, StartTime: '2026-03-05T10:00:00' }),
      makeClass({ Id: 1, StartTime: '2026-03-03T10:00:00' }),
      makeClass({ Id: 2, StartTime: '2026-03-04T10:00:00' }),
    ]);
    const result = flattenClasses(data);
    expect(result.map((c) => c.Id)).toEqual([1, 2, 3]);
  });

  it('returns empty array for empty calendar', () => {
    const data: WeeklyClassesResponse = { CalendarData: [] };
    expect(flattenClasses(data)).toEqual([]);
  });

  it('flattens classes across multiple zones', () => {
    const data: WeeklyClassesResponse = {
      CalendarData: [
        {
          ZoneName: 'Zone A',
          ClassesPerHour: [{ Hour: '1900-01-01T10:00:00', ClassesPerDay: [[makeClass({ Id: 1, StartTime: '2026-03-03T10:00:00' })]] }],
        },
        {
          ZoneName: 'Zone B',
          ClassesPerHour: [{ Hour: '1900-01-01T11:00:00', ClassesPerDay: [[makeClass({ Id: 2, StartTime: '2026-03-03T09:00:00' })]] }],
        },
      ],
    };
    const result = flattenClasses(data);
    expect(result.map((c) => c.Id)).toEqual([2, 1]);
  });

  it('flattens classes across multiple days', () => {
    const data: WeeklyClassesResponse = {
      CalendarData: [{
        ZoneName: 'Zone',
        ClassesPerHour: [{
          Hour: '1900-01-01T10:00:00',
          ClassesPerDay: [
            [makeClass({ Id: 1, StartTime: '2026-03-03T10:00:00' })],
            [makeClass({ Id: 2, StartTime: '2026-03-04T10:00:00' })],
          ],
        }],
      }],
    };
    const result = flattenClasses(data);
    expect(result.map((c) => c.Id)).toEqual([1, 2]);
  });
});

describe('isClassBookable', () => {
  it('returns bookable for Bookable status', () => {
    const result = isClassBookable('Bookable', null, '2099-01-01T10:00:00');
    expect(result).toEqual({ canBook: true, reason: 'bookable' });
  });

  it('returns awaitable for Awaitable status', () => {
    const result = isClassBookable('Awaitable', null, '2099-01-01T10:00:00');
    expect(result).toEqual({ canBook: true, reason: 'awaitable' });
  });

  it('returns too-soon when "Too soon to book" and start time is in the future', () => {
    const futureTime = new Date(Date.now() + 86400000).toISOString();
    const result = isClassBookable('Unavailable', 'Too soon to book', futureTime);
    expect(result).toEqual({ canBook: false, reason: 'too-soon' });
  });

  it('overrides "too soon" when class start time has passed', () => {
    const pastTime = new Date(Date.now() - 3600000).toISOString();
    const result = isClassBookable('Unavailable', 'Too soon to book', pastTime);
    expect(result).toEqual({ canBook: true, reason: 'past-start-override' });
  });

  it('returns unavailable for FullBooked status', () => {
    const result = isClassBookable('FullBooked', null, '2099-01-01T10:00:00');
    expect(result).toEqual({ canBook: false, reason: 'unavailable' });
  });

  it('returns unavailable for Unavailable without "too soon" reason', () => {
    const result = isClassBookable('Unavailable', 'Some other reason', '2099-01-01T10:00:00');
    expect(result).toEqual({ canBook: false, reason: 'unavailable' });
  });

  it('returns unavailable for Unavailable with null reason', () => {
    const result = isClassBookable('Unavailable', null, '2099-01-01T10:00:00');
    expect(result).toEqual({ canBook: false, reason: 'unavailable' });
  });
});
