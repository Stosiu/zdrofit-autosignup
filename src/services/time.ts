export const DEFAULT_OPEN_HOUR = 6;

export function getWarsawOpeningTimeUTC(openHour: number, forDate?: Date): Date {
  const now = new Date();
  const warsawNow = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Warsaw' }));
  const offsetMs = warsawNow.getTime() - now.getTime();

  const warsawTarget = forDate
    ? new Date(forDate.toLocaleString('en-US', { timeZone: 'Europe/Warsaw' }))
    : new Date(warsawNow);
  warsawTarget.setHours(openHour, 0, 0, 0);

  return new Date(warsawTarget.getTime() - offsetMs);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}
