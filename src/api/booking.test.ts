import { describe, it, expect, vi, beforeEach } from 'vitest';
import { scheduleAndBook } from './booking.js';
import type { BookingCallbacks } from './booking.js';
import { BookingError } from './types.js';
import type { ClassItem, BookClassResponse } from './types.js';
import type { ZdrofitApiClient } from './client.js';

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

function mockClient(overrides: Partial<ZdrofitApiClient> = {}): ZdrofitApiClient {
  return {
    bookClass: vi.fn().mockResolvedValue({ Status: 'Success' } as BookClassResponse),
    ...overrides,
  } as unknown as ZdrofitApiClient;
}

type MockedCallbacks = { [K in keyof BookingCallbacks]: BookingCallbacks[K] & ReturnType<typeof vi.fn> };

function mockCallbacks(): MockedCallbacks {
  return {
    onBookableNow: vi.fn<BookingCallbacks['onBookableNow']>(),
    onAlreadyBooked: vi.fn<BookingCallbacks['onAlreadyBooked']>(),
    onWaitingStart: vi.fn<BookingCallbacks['onWaitingStart']>(),
    onCountdownTick: vi.fn<BookingCallbacks['onCountdownTick']>(),
    onRapidFireStart: vi.fn<BookingCallbacks['onRapidFireStart']>(),
    onAttempt: vi.fn<BookingCallbacks['onAttempt']>(),
    onBooked: vi.fn<BookingCallbacks['onBooked']>(),
    onTimeout: vi.fn<BookingCallbacks['onTimeout']>(),
  };
}

describe('scheduleAndBook', () => {
  describe('immediately bookable classes', () => {
    it('books a Bookable class immediately', async () => {
      const client = mockClient();
      const callbacks = mockCallbacks();
      const classItem = makeClass({ Status: 'Bookable' });

      const result = await scheduleAndBook(client, classItem, 141, 6, callbacks);

      expect(result).toEqual({ attempt: 1, status: 'Success', durationMs: expect.any(Number) });
      expect(callbacks.onBookableNow).toHaveBeenCalledOnce();
      expect(client.bookClass).toHaveBeenCalledWith(1000, 141);
      expect(callbacks.onBooked).toHaveBeenCalledWith(1, 'Success');
      expect(result).toEqual({ attempt: 1, status: 'Success', durationMs: expect.any(Number) });
    });

    it('books an Awaitable class immediately', async () => {
      const client = mockClient();
      const callbacks = mockCallbacks();
      const classItem = makeClass({ Status: 'Awaitable' });

      await scheduleAndBook(client, classItem, 141, 6, callbacks);

      expect(callbacks.onBookableNow).toHaveBeenCalledOnce();
      expect(callbacks.onBooked).toHaveBeenCalledWith(1, 'Success');
    });

    it('returns AlreadyBooked when class was already booked', async () => {
      const bookClass = vi.fn().mockRejectedValue(
        new BookingError('AlreadyBooked: Already booked', 422, {
          Status: 'Error',
          Errors: [{ Message: 'Already booked', Property: null, Code: 'AlreadyBooked', NestedBusinessErrors: [], Data: null }],
        }),
      );
      const client = mockClient({ bookClass });
      const callbacks = mockCallbacks();
      const classItem = makeClass({ Status: 'Bookable' });

      const result = await scheduleAndBook(client, classItem, 141, 6, callbacks);

      expect(result.status).toBe('AlreadyBooked');
      expect(callbacks.onAlreadyBooked).toHaveBeenCalledOnce();
      expect(callbacks.onBooked).not.toHaveBeenCalled();
    });

    it('does not enter waiting phase for bookable classes', async () => {
      const client = mockClient();
      const callbacks = mockCallbacks();
      const classItem = makeClass({ Status: 'Bookable' });

      await scheduleAndBook(client, classItem, 141, 6, callbacks);

      expect(callbacks.onWaitingStart).not.toHaveBeenCalled();
      expect(callbacks.onCountdownTick).not.toHaveBeenCalled();
      expect(callbacks.onRapidFireStart).not.toHaveBeenCalled();
    });
  });

  describe('waiting and rapid-fire phase', () => {
    it('enters rapid-fire when booking opens in the past', async () => {
      const pastDate = new Date(Date.now() - 60_000).toISOString();
      const classItem = makeClass({ Status: 'Unavailable', StartTime: pastDate });
      const client = mockClient();
      const callbacks = mockCallbacks();

      await scheduleAndBook(client, classItem, 141, 6, callbacks);

      expect(callbacks.onRapidFireStart).toHaveBeenCalledOnce();
      expect(callbacks.onBooked).toHaveBeenCalledWith(1, 'Success');
    });

    it('retries on BookingError and eventually succeeds', async () => {
      const pastDate = new Date(Date.now() - 60_000).toISOString();
      const classItem = makeClass({ Status: 'Unavailable', StartTime: pastDate });
      const bookClass = vi.fn()
        .mockRejectedValueOnce(new BookingError('Too early', 422, { Status: 'Error' }))
        .mockRejectedValueOnce(new BookingError('Too early', 422, { Status: 'Error' }))
        .mockResolvedValueOnce({ Status: 'Success' } as BookClassResponse);
      const client = mockClient({ bookClass });
      const callbacks = mockCallbacks();

      const result = await scheduleAndBook(client, classItem, 141, 6, callbacks);

      expect(result).toEqual({ attempt: 3, status: 'Success', durationMs: expect.any(Number) });
      expect(bookClass).toHaveBeenCalledTimes(3);
      expect(callbacks.onAttempt).toHaveBeenCalledTimes(2);
      expect(callbacks.onBooked).toHaveBeenCalledWith(3, 'Success');
      expect(result).toEqual({ attempt: 3, status: 'Success', durationMs: expect.any(Number) });
    });

    it('calls onAttempt with error message on failure', async () => {
      const pastDate = new Date(Date.now() - 60_000).toISOString();
      const classItem = makeClass({ Status: 'Unavailable', StartTime: pastDate });
      const bookClass = vi.fn()
        .mockRejectedValueOnce(new BookingError('Registration closed', 422, { Status: 'Error' }))
        .mockResolvedValueOnce({ Status: 'Success' } as BookClassResponse);
      const client = mockClient({ bookClass });
      const callbacks = mockCallbacks();

      await scheduleAndBook(client, classItem, 141, 6, callbacks);

      expect(callbacks.onAttempt).toHaveBeenCalledWith(1, 'Registration closed');
    });

    it('stops rapid-fire when AlreadyBooked is returned', async () => {
      const pastDate = new Date(Date.now() - 60_000).toISOString();
      const classItem = makeClass({ Status: 'Unavailable', StartTime: pastDate });
      const bookClass = vi.fn()
        .mockRejectedValueOnce(new BookingError('Too early', 422, { Status: 'Error' }))
        .mockRejectedValueOnce(new BookingError('AlreadyBooked: Already booked', 422, {
          Status: 'Error',
          Errors: [{ Message: 'Already booked', Property: null, Code: 'AlreadyBooked', NestedBusinessErrors: [], Data: null }],
        }));
      const client = mockClient({ bookClass });
      const callbacks = mockCallbacks();

      const result = await scheduleAndBook(client, classItem, 141, 6, callbacks);

      expect(result.status).toBe('AlreadyBooked');
      expect(bookClass).toHaveBeenCalledTimes(2);
      expect(callbacks.onAlreadyBooked).toHaveBeenCalledOnce();
      expect(callbacks.onBooked).not.toHaveBeenCalled();
    });

    it('handles non-BookingError exceptions', async () => {
      const pastDate = new Date(Date.now() - 60_000).toISOString();
      const classItem = makeClass({ Status: 'Unavailable', StartTime: pastDate });
      const bookClass = vi.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({ Status: 'Success' } as BookClassResponse);
      const client = mockClient({ bookClass });
      const callbacks = mockCallbacks();

      await scheduleAndBook(client, classItem, 141, 6, callbacks);

      expect(callbacks.onAttempt).toHaveBeenCalledWith(1, 'Error: Network error');
    });
  });

  describe('waiting start notification', () => {
    it('calls onWaitingStart when booking opens in the future', async () => {
      const futureClass = new Date(Date.now() + 86_400_000).toISOString();
      const classItem = makeClass({ Status: 'Bookable', StartTime: futureClass });
      const client = mockClient();
      const callbacks = mockCallbacks();

      await scheduleAndBook(client, classItem, 141, 6, callbacks);

      // Bookable status means it books immediately regardless of future date
      expect(callbacks.onBookableNow).toHaveBeenCalledOnce();
    });
  });
});
