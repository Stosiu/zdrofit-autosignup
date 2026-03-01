import { config } from 'dotenv';
import { ZdrofitApiClient } from './api-client.js';
import { loadConfig } from './config.js';
import type { ClassStatus } from './types.js';

config();

const OPEN_HOUR = parseInt(process.env.ZDROFIT_OPEN_HOUR || '6', 10);
const POLL_DURATION_SECONDS = parseInt(process.env.ZDROFIT_POLL_DURATION_SECONDS || '180', 10);
const POLL_INTERVAL_SECONDS = parseInt(process.env.ZDROFIT_POLL_INTERVAL_SECONDS || '1', 10);

function getWarsawOpeningTimeUTC(): Date {
  const now = new Date();
  const warsawNow = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Warsaw' }));
  const offsetMs = warsawNow.getTime() - now.getTime();

  const warsawOpening = new Date(warsawNow);
  warsawOpening.setHours(OPEN_HOUR, 0, 0, 0);

  return new Date(warsawOpening.getTime() - offsetMs);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

async function main() {
  const appConfig = loadConfig();
  const client = new ZdrofitApiClient(appConfig.baseUrl);

  console.log('=== Zdrofit Poll & Book ===\n');

  console.log('Authenticating...');
  const loginResult = await client.authenticate(appConfig.auth);
  if (loginResult?.User?.Member) {
    console.log(`Logged in as: ${loginResult.User.Member.FirstName} ${loginResult.User.Member.LastName}`);
  } else {
    console.log('Authenticated via token');
  }

  const openingUTC = getWarsawOpeningTimeUTC();
  const preOpenUTC = new Date(openingUTC.getTime() - 3 * 60 * 1000);
  const now = new Date();

  console.log(`\nOpening time: ${formatTime(openingUTC)} UTC (${OPEN_HOUR}:00 Warsaw)`);
  console.log(`Poll starts:  ${formatTime(preOpenUTC)} UTC`);
  console.log(`Current time: ${formatTime(now)} UTC\n`);

  if (now < preOpenUTC) {
    const waitMs = preOpenUTC.getTime() - now.getTime();
    const waitMin = Math.ceil(waitMs / 60000);
    console.log(`Sleeping ${waitMin} minutes until ${formatTime(preOpenUTC)} UTC...`);
    await sleep(waitMs);
    console.log('Woke up, starting poll loop.\n');
  }

  const searchConfig = { ...appConfig.classSearch, allowedStatuses: ['Bookable'] as ClassStatus[] };
  const deadline = Date.now() + POLL_DURATION_SECONDS * 1000;
  let attempt = 0;

  while (Date.now() < deadline) {
    attempt++;
    console.log(`[${formatTime(new Date())}] Poll attempt ${attempt}...`);

    try {
      const weeklyClasses = await client.getWeeklyClasses(appConfig.classSearch.clubId, 6);
      const matches = client.findMatchingClasses(weeklyClasses, searchConfig);

      if (matches.length > 0) {
        const classToBook = matches[0];
        const date = new Date(classToBook.StartTime);
        console.log(
          `\nFound bookable class: ${classToBook.Name}\n` +
          `  ${date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })} ` +
          `${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}\n` +
          `  Spots: ${classToBook.BookingIndicator.Available}/${classToBook.BookingIndicator.Limit}\n` +
          `  ID: ${classToBook.Id}`
        );

        if (appConfig.dryRun) {
          console.log('\n--- DRY RUN MODE ---');
          console.log(`Would book: ${classToBook.Name} (ID: ${classToBook.Id})`);
          process.exit(0);
        }

        console.log('\nBooking...');
        const result = await client.bookClass(classToBook.Id, appConfig.classSearch.clubId);
        console.log('Booking successful!');
        console.log('Result:', JSON.stringify(result, null, 2));
        process.exit(0);
      }

      console.log(`  No bookable classes found. Retrying in ${POLL_INTERVAL_SECONDS}s...`);
    } catch (error) {
      console.error(`  Error: ${error instanceof Error ? error.message : error}`);
    }

    await sleep(POLL_INTERVAL_SECONDS * 1000);
  }

  console.error(`\nTimeout: no bookable class found after ${POLL_DURATION_SECONDS}s (${attempt} attempts).`);
  process.exit(1);
}

main().catch((error) => {
  console.error('Fatal error:', error.message);
  process.exit(1);
});
