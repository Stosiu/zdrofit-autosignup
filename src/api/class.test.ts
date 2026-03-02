import { describe, it, expect } from 'vitest';
import { isClassBookable } from './class.js';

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
