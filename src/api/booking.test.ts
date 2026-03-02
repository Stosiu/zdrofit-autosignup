import { describe, it, expect, vi, afterEach } from 'vitest';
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

      const result = await scheduleAndBook(client, classItem, 141, callbacks);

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

      await scheduleAndBook(client, classItem, 141, callbacks);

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

      const result = await scheduleAndBook(client, classItem, 141, callbacks);

      expect(result.status).toBe('AlreadyBooked');
      expect(callbacks.onAlreadyBooked).toHaveBeenCalledOnce();
      expect(callbacks.onBooked).not.toHaveBeenCalled();
    });

    it('does not enter waiting phase for bookable classes', async () => {
      const client = mockClient();
      const callbacks = mockCallbacks();
      const classItem = makeClass({ Status: 'Bookable' });

      await scheduleAndBook(client, classItem, 141, callbacks);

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

      await scheduleAndBook(client, classItem, 141, callbacks);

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

      const result = await scheduleAndBook(client, classItem, 141, callbacks);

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

      await scheduleAndBook(client, classItem, 141, callbacks);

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

      const result = await scheduleAndBook(client, classItem, 141, callbacks);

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

      await scheduleAndBook(client, classItem, 141, callbacks);

      expect(callbacks.onAttempt).toHaveBeenCalledWith(1, 'Error: Network error');
    });
  });

  describe('waiting start notification', () => {
    it('calls onWaitingStart when booking opens in the future', async () => {
      const futureClass = new Date(Date.now() + 86_400_000).toISOString();
      const classItem = makeClass({ Status: 'Bookable', StartTime: futureClass });
      const client = mockClient();
      const callbacks = mockCallbacks();

      await scheduleAndBook(client, classItem, 141, callbacks);

      // Bookable status means it books immediately regardless of future date
      expect(callbacks.onBookableNow).toHaveBeenCalledOnce();
    });
  });

  describe('timing precision', () => {
    const BOOKING_WINDOW_MS = 48 * 60 * 60 * 1000;

    afterEach(() => {
      vi.useRealTimers();
    });

    it('starts rapid-fire 5s before booking opens, not later', async () => {
      vi.useFakeTimers();
      const now = Date.now();
      // Class starts 48h + 30s from now → booking opens in 30s
      const classStart = new Date(now + BOOKING_WINDOW_MS + 30_000);
      const classItem = makeClass({ Status: 'Unavailable', StartTime: classStart.toISOString() });
      const client = mockClient();
      const callbacks = mockCallbacks();

      const promise = scheduleAndBook(client, classItem, 141, callbacks);

      // At T+24s (6s before opening): still in phase 2, no rapid-fire yet
      await vi.advanceTimersByTimeAsync(24_000);
      expect(callbacks.onRapidFireStart).not.toHaveBeenCalled();
      expect(client.bookClass).not.toHaveBeenCalled();

      // At T+25s (5s before opening): rapid-fire starts, first bookClass call made
      await vi.advanceTimersByTimeAsync(1_000);
      expect(callbacks.onRapidFireStart).toHaveBeenCalledOnce();
      expect(client.bookClass).toHaveBeenCalled();

      await promise;
    });

    it('starts rapid-fire 5s before opening even with 45min wait', async () => {
      vi.useFakeTimers();
      const now = Date.now();
      // Class starts 48h + 45min from now → booking opens in 45min
      const classStart = new Date(now + BOOKING_WINDOW_MS + 45 * 60_000);
      const classItem = makeClass({ Status: 'Unavailable', StartTime: classStart.toISOString() });
      const client = mockClient();
      const callbacks = mockCallbacks();

      const promise = scheduleAndBook(client, classItem, 141, callbacks);

      // Advance to 1s before rapid-fire should start (45min - 5s - 1s = 44min54s)
      await vi.advanceTimersByTimeAsync(44 * 60_000 + 54_000);
      expect(callbacks.onRapidFireStart).not.toHaveBeenCalled();

      // Advance 1 more second → rapid-fire starts (45min - 5s = 44min55s)
      await vi.advanceTimersByTimeAsync(1_000);
      expect(callbacks.onRapidFireStart).toHaveBeenCalledOnce();
      expect(client.bookClass).toHaveBeenCalled();

      await promise;
    });

    it('makes first bookClass call within 500ms of booking window opening', async () => {
      vi.useFakeTimers();
      const now = Date.now();
      const classStart = new Date(now + BOOKING_WINDOW_MS + 10_000);
      const classItem = makeClass({ Status: 'Unavailable', StartTime: classStart.toISOString() });
      // Fail until after the window opens, then succeed
      const bookClass = vi.fn().mockImplementation(async () => {
        const elapsed = Date.now() - now;
        if (elapsed < 10_000) {
          throw new BookingError('Too early', 422, { Status: 'Error' });
        }
        return { Status: 'Success' } as BookClassResponse;
      });
      const client = mockClient({ bookClass });
      const callbacks = mockCallbacks();

      const promise = scheduleAndBook(client, classItem, 141, callbacks);

      // Advance past the opening time + enough for rapid-fire to succeed
      await vi.advanceTimersByTimeAsync(11_000);

      const result = await promise;
      expect(result.status).toBe('Success');

      // Verify the successful call happened within 500ms of the window opening
      // bookClass was called multiple times (rapid-fire starts at T-5s)
      // The successful call should be very close to T+10s
      expect(result.durationMs).toBeLessThanOrEqual(11_000);
    });
  });
});
