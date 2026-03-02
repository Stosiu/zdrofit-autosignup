import { log } from './log.js';
import type { ClassItem, ClassStatus } from '~/core/types.js';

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

export function formatClassTime(startTime: string): string {
  const date = new Date(startTime);
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'short' });
  const day = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${weekday} ${day} ${time}`;
}

export function formatClassRow(c: ClassItem): string {
  const time = new Date(c.StartTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const spots = `${c.BookingIndicator.Available}/${c.BookingIndicator.Limit}`;
  const colorFn = statusColor(c.Status);
  return `${pad(String(c.Id), 8)} ${pad(time, 7)} ${pad(c.Name, 32)} ${pad(c.Trainer, 22)} ${colorFn(pad(c.Status, 12))} ${spots}`;
}

export function printClassTable(classes: ClassItem[]): void {
  if (classes.length === 0) {
    console.log('No classes found.');
    return;
  }

  const header = `${pad('ID', 8)} ${pad('Time', 7)} ${pad('Name', 32)} ${pad('Trainer', 22)} ${pad('Status', 12)} Spots`;
  console.log(log.dim(header));
  console.log(log.dim('─'.repeat(header.length)));

  for (const c of classes) {
    console.log(formatClassRow(c));
  }

  console.log(log.dim(`\n${classes.length} classes total`));
}

export function formatDateLabel(date: Date): string {
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
}

export function formatClassChoice(c: ClassItem): string {
  const time = formatClassTime(c.StartTime);
  const spots = `${c.BookingIndicator.Available}/${c.BookingIndicator.Limit}`;
  const colorFn = statusColor(c.Status);
  return `${c.Name} — ${time} — ${colorFn(c.Status)} (${spots})`;
}
