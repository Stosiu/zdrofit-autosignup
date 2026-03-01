import { config } from 'dotenv';
import { ZdrofitApiClient } from './api-client.js';
import { loadConfig } from './config.js';
import { BookingError } from './types.js';

config();

const POLL_INTERVAL_MS = 1000;

function parseClassIds(): number[] {
  const args = process.argv.slice(2);
  const ids: number[] = [];

  for (const arg of args) {
    if (arg.startsWith('--')) continue;
    const num = parseInt(arg, 10);
    if (!isNaN(num) && num > 0 && String(num).length > 3) {
      ids.push(num);
    }
  }

  return ids;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const appConfig = loadConfig();
  const classIds = parseClassIds();

  if (classIds.length === 0) {
    console.error('Usage: npm run book:watch -- <email> <password> <classId1> [classId2] [classId3] ...');
    console.error('Example: npm run book:watch -- user@email.com pass123 48291 48305');
    process.exit(1);
  }

  const client = new ZdrofitApiClient(appConfig.baseUrl);

  console.log('=== Zdrofit Watch & Book ===\n');

  console.log('Authenticating...');
  const loginResult = await client.authenticate(appConfig.auth);
  if (loginResult?.User?.Member) {
    console.log(`Logged in as: ${loginResult.User.Member.FirstName} ${loginResult.User.Member.LastName}`);
  } else {
    console.log('Authenticated via token');
  }

  console.log(`\nWatching class IDs: ${classIds.join(', ')}`);
  console.log(`Club: ${appConfig.classSearch.clubId}`);
  console.log(`Polling every ${POLL_INTERVAL_MS / 1000}s\n`);

  const booked = new Set<number>();
  let attempt = 0;

  while (booked.size < classIds.length) {
    attempt++;
    const remaining = classIds.filter((id) => !booked.has(id));
    console.log(`[${formatTime(new Date())}] Poll #${attempt} — watching ${remaining.length} class(es)...`);

    try {
      const weeklyClasses = await client.getWeeklyClasses(appConfig.classSearch.clubId, 6);

      for (const zone of weeklyClasses.CalendarData) {
        for (const hourBlock of zone.ClassesPerHour) {
          for (const dayClasses of hourBlock.ClassesPerDay) {
            for (const classItem of dayClasses) {
              if (!remaining.includes(classItem.Id)) continue;

              const date = new Date(classItem.StartTime);
              const timeStr = `${date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;

              const available = classItem.BookingIndicator?.Available ?? 0;
              const limit = classItem.BookingIndicator?.Limit ?? 0;
              const canBook = available > 0 || classItem.Status === 'Bookable' || classItem.Status === 'Awaitable';

              const isUnexpected = available > 0 && classItem.Status !== 'Bookable' && classItem.Status !== 'Awaitable';
              if (isUnexpected) {
                console.log(`  !! ${classItem.Name} (${classItem.Id}) @ ${timeStr} — ${classItem.Status} but ${available} spots open:`);
                console.log(JSON.stringify(classItem, null, 2));
              }

              if (canBook) {
                const action = classItem.Status === 'Awaitable' ? 'WAITLIST' : 'BOOKABLE';
                console.log(`  >> ${classItem.Name} (${classItem.Id}) @ ${timeStr} — ${action} (${available}/${limit})`);

                if (appConfig.dryRun) {
                  console.log(`     [DRY RUN] Would book ${classItem.Id}`);
                  booked.add(classItem.Id);
                  continue;
                }

                try {
                  await client.bookClass(classItem.Id, appConfig.classSearch.clubId);
                  console.log(`     ${action === 'WAITLIST' ? 'JOINED WAITLIST!' : 'BOOKED!'}`);
                  booked.add(classItem.Id);
                } catch (err) {
                  if (err instanceof BookingError) {
                    console.error(`     Booking failed (${err.status}): ${err.message}`);
                    console.error('     Response:', JSON.stringify(err.body, null, 2));
                  } else {
                    console.error(`     Booking failed: ${err instanceof Error ? err.message : err}`);
                  }
                }
              } else {
                const reason = classItem.StatusReason ? ` [${classItem.StatusReason}]` : '';
                console.log(`  -- ${classItem.Name} (${classItem.Id}) @ ${timeStr} — ${classItem.Status}${reason} (${available}/${limit})`);
              }
            }
          }
        }
      }
    } catch (error) {
      console.error(`  Error: ${error instanceof Error ? error.message : error}`);
    }

    if (booked.size < classIds.length) {
      await sleep(POLL_INTERVAL_MS);
    }
  }

  console.log(`\nDone — booked ${booked.size}/${classIds.length} class(es).`);
}

main().catch((error) => {
  console.error('Fatal error:', error.message);
  process.exit(1);
});
