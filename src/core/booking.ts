import type { ZdrofitApiClient } from './client.js';
import type { ClassItem } from './types.js';
import { BookingError } from './types.js';
import { sleep, formatCountdown } from './time.js';

const POLL_TIMEOUT_MS = 3 * 60 * 1000;
const RAPID_FIRE_INTERVAL_MS = 500;
const BOOKING_WINDOW_MS = 48 * 60 * 60 * 1000;

function isAlreadyBooked(err: unknown): boolean {
  return err instanceof BookingError && err.body.Errors?.some((e) => e.Code === 'AlreadyBooked') === true;
}

export interface BookingCallbacks {
  onBookableNow(): void;
  onAlreadyBooked(): void;
  onWaitingStart(opensAt: string, countdown: string): void;
  onCountdownTick(remaining: string, phase: 'idle' | 'approaching' | 'imminent'): void;
  onRapidFireStart(): void;
  onAttempt(attempt: number, error?: string): void;
  onNewError(error: string, firstSeenAttempt: number): void;
  onBooked(attempt: number): void;
  onTimeout(attempts: number, durationSec: number, errorSummary: Map<string, number>): void;
}

export interface BookingResult {
  attempt: number;
  status: string;
  durationMs: number;
}

export async function scheduleAndBook(
  client: ZdrofitApiClient,
  classItem: ClassItem,
  clubId: number,
  callbacks: BookingCallbacks,
): Promise<BookingResult> {
  const startTime = Date.now();
  const classDate = new Date(classItem.StartTime);
  const bookingOpensAt = new Date(classDate.getTime() - BOOKING_WINDOW_MS);
  const now = new Date();

  if (classItem.Status === 'Bookable' || classItem.Status === 'Awaitable') {
    callbacks.onBookableNow();
    try {
      const result = await client.bookClass(classItem.Id, clubId);
      callbacks.onBooked(1);
      return { attempt: 1, status: result.Status, durationMs: Date.now() - startTime };
    } catch (err) {
      if (isAlreadyBooked(err)) {
        callbacks.onAlreadyBooked();
        return { attempt: 1, status: 'AlreadyBooked', durationMs: Date.now() - startTime };
      }
      throw err;
    }
  }

  const msUntilOpen = bookingOpensAt.getTime() - now.getTime();
  if (msUntilOpen > 0) {
    const openTimeStr = bookingOpensAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    callbacks.onWaitingStart(openTimeStr, formatCountdown(msUntilOpen));
  }

  // Countdown: adaptive intervals based on remaining time
  while (true) {
    const remaining = bookingOpensAt.getTime() - Date.now();
    if (remaining <= 0) break;

    let phase: 'idle' | 'approaching' | 'imminent';
    let interval: number;

    if (remaining > 10 * 60_000) {
      // >10min: check every 5min
      phase = 'idle';
      interval = Math.min(5 * 60_000, remaining - 10 * 60_000);
    } else if (remaining > 60_000) {
      // 1min–10min: check every 1min
      phase = 'idle';
      interval = Math.min(60_000, remaining - 60_000);
    } else if (remaining > 10_000) {
      // 10s–1min: check every 10s
      phase = 'approaching';
      interval = Math.min(10_000, remaining - 10_000);
    } else {
      // <10s: check every 1s
      phase = 'imminent';
      interval = 1_000;
    }

    callbacks.onCountdownTick(formatCountdown(remaining), phase);
    await sleep(Math.max(interval, 1_000));
  }

  // Re-authenticate before rapid-fire — the JWT likely expired during the wait
  await client.refreshAuth();

  // Phase 4: rapid-fire booking
  callbacks.onRapidFireStart();
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  let attempt = 0;
  const errorCounts = new Map<string, number>();
  const seenErrors = new Set<string>();

  while (Date.now() < deadline) {
    attempt++;
    try {
      const result = await client.bookClass(classItem.Id, clubId);
      callbacks.onBooked(attempt);
      return { attempt, status: result.Status, durationMs: Date.now() - startTime };
    } catch (err) {
      if (isAlreadyBooked(err)) {
        callbacks.onAlreadyBooked();
        return { attempt, status: 'AlreadyBooked', durationMs: Date.now() - startTime };
      }
      const msg = err instanceof BookingError ? err.message : String(err);
      errorCounts.set(msg, (errorCounts.get(msg) ?? 0) + 1);

      if (!seenErrors.has(msg)) {
        seenErrors.add(msg);
        callbacks.onNewError(msg, attempt);
      }

      if (attempt <= 5 || attempt % 10 === 0) {
        callbacks.onAttempt(attempt, msg);
      }
    }
    await sleep(RAPID_FIRE_INTERVAL_MS);
  }

  callbacks.onTimeout(attempt, POLL_TIMEOUT_MS / 1000, errorCounts);
  throw new Error(`Timeout: failed to book after ${attempt} attempts (${POLL_TIMEOUT_MS / 1000}s).`);
}
