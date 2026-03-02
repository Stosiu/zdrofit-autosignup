import type { ClassItem, WeeklyClassesResponse } from '~/types.js';

export function flattenClasses(weeklyClasses: WeeklyClassesResponse): ClassItem[] {
  const all: ClassItem[] = [];
  for (const zone of weeklyClasses.CalendarData) {
    for (const hourBlock of zone.ClassesPerHour) {
      for (const dayClasses of hourBlock.ClassesPerDay) {
        all.push(...dayClasses);
      }
    }
  }
  return all.sort((a, b) => new Date(a.StartTime).getTime() - new Date(b.StartTime).getTime());
}

export function isClassBookable(
  status: string,
  statusReason: string | null,
  startTime: string,
): { canBook: boolean; reason: 'bookable' | 'awaitable' | 'too-soon' | 'past-start-override' | 'unavailable' } {
  const tooSoon = status === 'Unavailable' && statusReason === 'Too soon to book';

  if (tooSoon) {
    const classStart = new Date(startTime);
    if (classStart.getTime() < Date.now()) {
      return { canBook: true, reason: 'past-start-override' };
    }
    return { canBook: false, reason: 'too-soon' };
  }

  if (status === 'Bookable') return { canBook: true, reason: 'bookable' };
  if (status === 'Awaitable') return { canBook: true, reason: 'awaitable' };

  return { canBook: false, reason: 'unavailable' };
}
