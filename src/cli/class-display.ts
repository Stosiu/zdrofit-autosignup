import { log } from './log.js';

export function statusColor(status: string): (text: string) => string {
  switch (status) {
    case 'Bookable': return log.success;
    case 'Awaitable': return log.warn;
    case 'FullBooked': return log.muted;
    case 'Unavailable': return log.muted;
    default: return log.muted;
  }
}

export function pad(str: string, len: number): string {
  return str.length >= len ? str.slice(0, len) : str + ' '.repeat(len - str.length);
}

export function formatDateLabel(date: Date): string {
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
}
