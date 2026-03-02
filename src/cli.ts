import { input, password as passwordPrompt } from '@inquirer/prompts';
import search from '@inquirer/search';
import { ZdrofitApiClient } from '~/api-client.js';
import { formatClassChoice } from '~/class-display.js';
import { log } from '~/log.js';
import { flattenClasses } from '~/services/class.js';
import { scheduleAndBook } from '~/services/booking.js';
import { DEFAULT_OPEN_HOUR } from '~/services/time.js';
import type { BookingCallbacks } from '~/services/booking.js';
import type { AuthConfig } from '~/config.js';
import type { Club } from '~/types.js';

const BASE_URL = 'https://zdrofit.perfectgym.pl/ClientPortal2';

function parseClubArg(): number | undefined {
  const arg = process.argv.find((a) => a.startsWith('--club='));
  if (!arg) return undefined;
  const val = parseInt(arg.split('=')[1], 10);
  return Number.isNaN(val) ? undefined : val;
}

async function loginFlow(client: ZdrofitApiClient): Promise<void> {
  const email = await input({ message: 'Email:' });
  const password = await passwordPrompt({ message: 'Password:' });

  const auth: AuthConfig = { credentials: { email, password } };
  const result = await client.authenticate(auth);
  if (result?.User?.Member) {
    console.log(`Logged in as: ${result.User.Member.FirstName} ${result.User.Member.LastName}`);
  }
}

async function selectClub(client: ZdrofitApiClient): Promise<number> {
  const clubs = await client.getAvailableClubs();

  if (clubs.length === 1) {
    console.log(`Club: ${log.info(clubs[0].FullName)}`);
    return clubs[0].Id;
  }

  console.log();
  const choices = clubs.map((c: Club) => ({ name: `${c.FullName} (ID: ${c.Id})`, value: c.Id }));
  const clubId = await search<number>({
    message: '🏋️ Select club (type to filter):',
    theme: { prefix: '' },
    source: (term) => {
      if (!term) return choices;
      const lower = term.toLowerCase();
      return choices.filter((ch) => ch.name.toLowerCase().includes(lower));
    },
  });

  return clubId;
}

const bookingCallbacks: BookingCallbacks = {
  onBookableNow() {
    console.log('Class is bookable now. Booking...');
  },
  onWaitingStart(opensAt, countdown, openHour) {
    console.log(`Booking opens at ${log.info(opensAt)} (${openHour}:00 Warsaw time on class date)`);
    console.log(`Waiting ${countdown}...\n`);
  },
  onCountdownTick(remaining, phase) {
    if (phase === 'idle') {
      console.log(log.dim(`Waiting... booking opens in ${remaining}`));
    } else {
      console.log(`Booking opens in ${log.warn(remaining)}`);
    }
  },
  onRapidFireStart() {
    console.log(log.header('\nRapid-fire booking started'));
  },
  onAttempt(attempt, error) {
    console.log(log.dim(`  Attempt ${attempt}: ${error}`));
  },
  onBooked(attempt, status) {
    if (attempt === 1) {
      console.log(log.success(`Booked! Status: ${status}`));
    } else {
      console.log(log.success(`\nBooked on attempt ${attempt}! Status: ${status}`));
    }
  },
  onTimeout(attempts, durationSec) {
    console.error(log.error(`\nTimeout: failed to book after ${attempts} attempts (${durationSec}s).`));
  },
};

async function main() {
  console.log(log.header('=== Zdrofit CLI ===\n'));

  const client = new ZdrofitApiClient(BASE_URL);
  await loginFlow(client);

  const clubArg = parseClubArg();
  const clubId = clubArg ?? await selectClub(client);

  console.log('\nFetching classes...\n');
  const weeklyClasses = await client.getWeeklyClasses(clubId, 6);
  const all = flattenClasses(weeklyClasses)
    .filter((c) => new Date(c.StartTime).getTime() > Date.now());

  if (all.length === 0) {
    console.log('No upcoming classes found.');
    return;
  }

  const choices = all.map((c) => ({
    name: formatClassChoice(c),
    value: c.Id,
  }));

  const classId = await search<number>({
    message: 'Pick a class (type to filter):',
    theme: { prefix: '' },
    source: (term) => {
      if (!term) return choices;
      const lower = term.toLowerCase();
      return choices.filter((ch) => ch.name.toLowerCase().includes(lower));
    },
  });

  const chosen = all.find((c) => c.Id === classId)!;
  const dateStr = new Date(chosen.StartTime).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
  const timeStr = new Date(chosen.StartTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  console.log(`\nSelected: ${log.className(chosen.Name)} — ${dateStr} ${timeStr} [${chosen.Status}]\n`);

  await scheduleAndBook(client, chosen, clubId, DEFAULT_OPEN_HOUR, bookingCallbacks);
}

main().catch((error) => {
  console.error(log.error(`Fatal error: ${error instanceof Error ? error.message : error}`));
  process.exit(1);
});
