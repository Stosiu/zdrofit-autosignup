import type { ZdrofitApiClient } from '~/api-client.js';
import type { ClassItem } from '~/types.js';
import { BookingError } from '~/types.js';
import { getWarsawOpeningTimeUTC, sleep, formatCountdown } from '~/services/time.js';

const POLL_TIMEOUT_MS = 3 * 60 * 1000;
const RAPID_FIRE_INTERVAL_MS = 500;

export interface BookingCallbacks {
  onBookableNow(): void;
  onWaitingStart(opensAt: string, countdown: string, openHour: number): void;
  onCountdownTick(remaining: string, phase: 'idle' | 'approaching'): void;
  onRapidFireStart(): void;
  onAttempt(attempt: number, error?: string): void;
  onBooked(attempt: number, status: string): void;
  onTimeout(attempts: number, durationSec: number): void;
}

export async function scheduleAndBook(
  client: ZdrofitApiClient,
  classItem: ClassItem,
  clubId: number,
  openHour: number,
  callbacks: BookingCallbacks,
): Promise<void> {
  const classDate = new Date(classItem.StartTime);
  const bookingOpensAt = getWarsawOpeningTimeUTC(openHour, classDate);
  const now = new Date();

  if (classItem.Status === 'Bookable' || classItem.Status === 'Awaitable') {
    callbacks.onBookableNow();
    const result = await client.bookClass(classItem.Id, clubId);
    callbacks.onBooked(1, result.Status);
    return;
  }

  const msUntilOpen = bookingOpensAt.getTime() - now.getTime();
  if (msUntilOpen > 0) {
    const openTimeStr = bookingOpensAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    callbacks.onWaitingStart(openTimeStr, formatCountdown(msUntilOpen), openHour);
  }

  // Phase 1: > T-15s
  while (true) {
    const remaining = bookingOpensAt.getTime() - Date.now();
    if (remaining <= 15_000) break;
    const interval = Math.min(60_000, remaining - 15_000);
    callbacks.onCountdownTick(formatCountdown(remaining), 'idle');
    await sleep(interval);
  }

  // Phase 2: T-15s to T-5s
  while (true) {
    const remaining = bookingOpensAt.getTime() - Date.now();
    if (remaining <= 5_000) break;
    callbacks.onCountdownTick(formatCountdown(remaining), 'approaching');
    await sleep(1_000);
  }

  // Phase 3: rapid-fire booking
  callbacks.onRapidFireStart();
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  let attempt = 0;

  while (Date.now() < deadline) {
    attempt++;
    try {
      const result = await client.bookClass(classItem.Id, clubId);
      callbacks.onBooked(attempt, result.Status);
      return;
    } catch (err) {
      const msg = err instanceof BookingError ? err.message : String(err);
      if (attempt <= 5 || attempt % 10 === 0) {
        callbacks.onAttempt(attempt, msg);
      }
    }
    await sleep(RAPID_FIRE_INTERVAL_MS);
  }

  callbacks.onTimeout(attempt, POLL_TIMEOUT_MS / 1000);
  throw new Error(`Timeout: failed to book after ${attempt} attempts (${POLL_TIMEOUT_MS / 1000}s).`);
}
