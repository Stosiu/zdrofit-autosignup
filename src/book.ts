import { config } from 'dotenv';
import { ZdrofitApiClient } from './api-client.js';
import { loadConfig } from './config.js';
import type { ClassItem } from './types.js';

config();

async function main() {
  const appConfig = loadConfig();
  const client = new ZdrofitApiClient(appConfig.baseUrl);

  console.log('=== Zdrofit Class Booker ===\n');

  // Authenticate
  console.log('Authenticating...');
  const loginResult = await client.authenticate(appConfig.auth);
  if (loginResult?.User?.Member) {
    console.log(`Logged in as: ${loginResult.User.Member.FirstName} ${loginResult.User.Member.LastName}`);
  } else {
    console.log('Authenticated via token');
  }

  // Get club info
  const clubs = await client.getAvailableClubs();
  const club = clubs.find((c) => c.Id === appConfig.classSearch.clubId);
  console.log(`Club: ${club?.FullName || `ID ${appConfig.classSearch.clubId}`}\n`);

  // Fetch classes
  console.log('Fetching weekly classes...');
  const weeklyClasses = await client.getWeeklyClasses(appConfig.classSearch.clubId, 6);

  const totalClasses = weeklyClasses.CalendarData.reduce((acc, zone) => {
    return acc + zone.ClassesPerHour.reduce((hourAcc, hour) => {
      return hourAcc + hour.ClassesPerDay.flat().length;
    }, 0);
  }, 0);
  console.log(`Found ${totalClasses} total classes\n`);

  // Find matching classes
  const matchingClasses = client.findMatchingClasses(weeklyClasses, appConfig.classSearch);

  console.log(
    `Search criteria:\n` +
    `  Name contains: "${appConfig.classSearch.nameContains}"\n` +
    `  Hours: ${appConfig.classSearch.minHour}:00 - ${appConfig.classSearch.maxHour}:00\n` +
    `  Statuses: [${appConfig.classSearch.allowedStatuses.join(', ')}]\n` +
    `  Min spots: ${appConfig.classSearch.minAvailableSpots ?? 'any'}\n`
  );

  if (matchingClasses.length === 0) {
    console.log('No classes found matching criteria.');
    process.exit(0);
  }

  console.log(`Found ${matchingClasses.length} matching classes:\n`);

  matchingClasses.forEach((c: ClassItem, i: number) => {
    const date = new Date(c.StartTime);
    console.log(
      `  ${i + 1}. ${c.Name}\n` +
      `     ${date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })} ` +
      `${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}\n` +
      `     Status: ${c.Status} | Spots: ${c.BookingIndicator.Available}/${c.BookingIndicator.Limit}\n` +
      `     Trainer: ${c.Trainer}\n` +
      `     ID: ${c.Id}\n`
    );
  });

  // Book first matching class
  const classToBook = matchingClasses[0];

  if (appConfig.dryRun) {
    console.log('--- DRY RUN MODE ---');
    console.log(`Would book: ${classToBook.Name} (ID: ${classToBook.Id})`);
    process.exit(0);
  }

  console.log('--- BOOKING ---');
  console.log(`Booking: ${classToBook.Name} (ID: ${classToBook.Id})`);

  try {
    const result = await client.bookClass(classToBook.Id, appConfig.classSearch.clubId);
    console.log('Booking successful!');
    console.log('Result:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('Booking failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Error:', error.message);
  process.exit(1);
});
