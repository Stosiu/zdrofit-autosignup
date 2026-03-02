import { input, password as passwordPrompt, confirm } from '@inquirer/prompts';
import search from '@inquirer/search';
import { ZdrofitApiClient } from '~/api/client.js';
import { loadAccounts, saveAccount } from './accounts.js';
import type { SavedAccount } from './accounts.js';
import { log } from './log.js';
import { flattenClasses } from '~/api/class.js';
import { scheduleAndBook } from '~/api/booking.js';
import { DEFAULT_OPEN_HOUR } from '~/api/time.js';
import type { BookingCallbacks } from '~/api/booking.js';
import type { AuthConfig, Club } from '~/api/types.js';
import { classSearch, QUEUE_VALUE } from './class-search.js';
import { accountSelect } from './account-select.js';
import { enableQuitListener, withPrompt } from './quit-listener.js';

const BASE_URL = 'https://zdrofit.perfectgym.pl/ClientPortal2';
const NO_PREFIX = { prefix: '' };

function parseClubArg(): number | undefined {
  const arg = process.argv.find((a) => a.startsWith('--club='));
  if (!arg) return undefined;
  const val = parseInt(arg.split('=')[1], 10);
  return Number.isNaN(val) ? undefined : val;
}

interface LoginResult {
  email: string;
  password: string;
  name: string;
}

async function loginFlow(client: ZdrofitApiClient): Promise<LoginResult> {
  const email = await withPrompt(() => input({ message: '📧 Email:', theme: NO_PREFIX }));
  const password = await withPrompt(() => passwordPrompt({ message: '🔑 Password:', theme: NO_PREFIX }));

  const auth: AuthConfig = { credentials: { email, password } };
  const result = await client.authenticate(auth);
  const member = result?.User?.Member;
  const name = member ? `${member.FirstName} ${member.LastName}` : email;

  if (member) {
    console.log(`Logged in as: ${name}`);
  }

  return { email, password, name };
}

async function offerSaveAccount(client: ZdrofitApiClient, loginResult: LoginResult): Promise<void> {
  const shouldSave = await withPrompt(() => confirm({ message: '💾 Save this account for next time?', theme: NO_PREFIX }));
  if (shouldSave) {
    await saveAccount({
      email: loginResult.email,
      password: loginResult.password,
      token: client.getToken() ?? '',
      name: loginResult.name,
    });
  }
}

async function tryTokenAuth(client: ZdrofitApiClient, account: SavedAccount): Promise<boolean> {
  client.setTokens(account.token);
  try {
    await client.getAvailableClubs();
    return true;
  } catch {
    return false;
  }
}

async function loginWithSavedCredentials(client: ZdrofitApiClient, account: SavedAccount): Promise<boolean> {
  try {
    const auth: AuthConfig = { credentials: { email: account.email, password: account.password } };
    const result = await client.authenticate(auth);
    const member = result?.User?.Member;
    const name = member ? `${member.FirstName} ${member.LastName}` : account.email;
    console.log(`Logged in as: ${name}`);
    await saveAccount({ ...account, token: client.getToken() ?? '', name });
    return true;
  } catch {
    return false;
  }
}

async function authFlow(client: ZdrofitApiClient): Promise<void> {
  const accounts = await loadAccounts();

  if (accounts.length === 0) {
    const result = await loginFlow(client);
    await offerSaveAccount(client, result);
    return;
  }

  const choice = await withPrompt(() => accountSelect({ message: 'Choose account:', theme: NO_PREFIX, accounts }));

  if (choice === 'new') {
    const result = await loginFlow(client);
    await offerSaveAccount(client, result);
    return;
  }

  const freshAccounts = await loadAccounts();
  const account = freshAccounts.find((a) => a.email === choice)!;
  console.log(`Authenticating as ${account.name}...`);

  if (await tryTokenAuth(client, account)) {
    console.log(`Logged in as: ${account.name}`);
    return;
  }

  console.log('Token expired, re-authenticating...');
  if (await loginWithSavedCredentials(client, account)) {
    return;
  }

  console.log('Saved credentials failed. Please log in manually.');
  const result = await loginFlow(client);
  await offerSaveAccount(client, result);
}

async function selectClub(client: ZdrofitApiClient): Promise<number> {
  const clubs = await client.getAvailableClubs();

  if (clubs.length === 1) {
    console.log(`Club: ${log.info(clubs[0].FullName)}`);
    return clubs[0].Id;
  }

  console.log();
  const choices = clubs.map((c: Club) => ({ name: `${c.FullName} (ID: ${c.Id})`, value: c.Id }));
  const clubId = await withPrompt(() => search<number>({
    message: '🏋️ Select club (type to filter):',
    theme: NO_PREFIX,
    source: (term) => {
      if (!term) return choices;
      const lower = term.toLowerCase();
      return choices.filter((ch) => ch.name.toLowerCase().includes(lower));
    },
  }));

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
  enableQuitListener();
  console.log(log.header('=== Zdrofit CLI ===\n'));

  const client = new ZdrofitApiClient(BASE_URL);
  await authFlow(client);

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

  const classResult = await withPrompt(() => classSearch({ message: 'Pick a class:', theme: NO_PREFIX, classes: all }));

  if (classResult === QUEUE_VALUE) {
    console.log('Queued. Exiting.');
    process.exit(0);
  }

  const classId = classResult;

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
