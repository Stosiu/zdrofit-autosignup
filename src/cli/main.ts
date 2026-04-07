import { initSentry, setSentryUser, flushSentry, Sentry, isCompiledBinary } from '~/core/sentry.js';

initSentry();

import { input, password as passwordPrompt, confirm } from '@inquirer/prompts';
import { clubSelect, BACK_VALUE as CLUB_BACK_VALUE } from './club-select.js';
import { toggleFavoriteClub } from './accounts.js';
import { ZdrofitApiClient, isTokenFresh } from '~/core/client.js';
import { loadAccounts, saveAccount } from './accounts.js';
import type { SavedAccount } from './accounts.js';
import { log } from './log.js';
import { flattenClasses } from '~/core/class.js';
import { scheduleAndBook } from '~/core/booking.js';
import type { BookingCallbacks, BookingResult } from '~/core/booking.js';
import { RELEASES_PAGE } from '~/core/updater.js';
import type { AuthConfig } from '~/core/types.js';
import { classSearch, CLASS_BACK_VALUE } from './class-search.js';
import { accountSelect } from './account-select.js';
import { enableQuitListener, withPrompt, quit } from './quit-listener.js';
import { checkForUpdate, applyUpdate, cleanupOldBinary } from '~/core/updater.js';
import figlet from 'figlet';
import ansiShadow from 'figlet/importable-fonts/ANSI Shadow.js';
import pkg from '../../package.json' with { type: 'json' };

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
    console.log(`Logged in as ${log.info(name)}`);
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
  if (!isTokenFresh(account.token)) return false;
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
    console.log(`Session restored for ${log.info(name)}`);
    await saveAccount({ ...account, token: client.getToken() ?? '', name });
    return true;
  } catch {
    return false;
  }
}

async function authFlow(client: ZdrofitApiClient): Promise<string> {
  const accounts = await loadAccounts();

  if (accounts.length === 0) {
    const result = await loginFlow(client);
    await offerSaveAccount(client, result);
    return result.name;
  }

  const choice = await withPrompt(() => accountSelect({ message: 'Choose account:', theme: NO_PREFIX, accounts }));

  if (choice === 'new') {
    const result = await loginFlow(client);
    await offerSaveAccount(client, result);
    return result.name;
  }

  const freshAccounts = await loadAccounts();
  const account = freshAccounts.find((a) => a.email === choice)!;
  console.log(`Restoring session for ${log.info(account.name)}...`);

  if (await tryTokenAuth(client, account)) {
    console.log(`Session restored for ${log.info(account.name)}`);
    return account.name;
  }

  console.log(log.dim('Token expired or expiring soon, re-authenticating...'));
  if (await loginWithSavedCredentials(client, account)) {
    return account.name;
  }

  console.log(log.error('Saved credentials failed. Please log in manually.'));
  const result = await loginFlow(client);
  await offerSaveAccount(client, result);
  return result.name;
}

const bookingCallbacks: BookingCallbacks = {
  onBookableNow() {
    console.log('Class is bookable now. Booking...');
  },
  onAlreadyBooked() {
    console.log(log.warn('\nYou have already booked this class.'));
  },
  onWaitingStart(opensAt, countdown) {
    console.log(`Booking opens at ${log.info(opensAt)} (48h before class)`);
    console.log(`Waiting ${countdown}...\n`);
  },
  onCountdownTick(remaining, phase) {
    if (phase === 'idle') {
      console.log(log.dim(`Waiting... booking opens in ${remaining}`));
    } else if (phase === 'approaching') {
      console.log(`Almost there! Booking opens in ${log.warn(remaining)}`);
    } else {
      console.log(log.error(`🔥 ${remaining} — get ready!`));
    }
  },
  onRapidFireStart() {
    console.log(log.header('\nRapid-fire booking started'));
  },
  onAttempt(attempt, error) {
    console.log(log.dim(`  Attempt ${attempt}: ${error}`));
  },
  onNewError(error, firstSeenAttempt) {
    console.log(log.warn(`  ⚠ New error type at attempt ${firstSeenAttempt}: ${error}`));
  },
  onBooked(attempt) {
    if (attempt === 1) {
      console.log(log.success('Booked!'));
    } else {
      console.log(log.success(`\nBooked on attempt ${attempt}!`));
    }
  },
  onTimeout(attempts, durationSec, errorSummary) {
    console.error(log.error(`\nTimeout: failed to book after ${attempts} attempts (${durationSec}s).`));
    if (errorSummary.size > 0) {
      console.error(log.error('Error summary:'));
      for (const [msg, count] of errorSummary) {
        console.error(log.error(`  ${count}x — ${msg}`));
      }
    }
  },
};

async function handleUpdate(): Promise<void> {
  if (!isCompiledBinary()) {
    console.log(log.dim('Updates are disabled in dev mode.'));
    return;
  }
  console.log(`Current version: ${pkg.version}`);
  console.log('Checking for updates...');
  const result = await checkForUpdate(pkg.version);

  if (!result.available || !result.info) {
    console.log('Already up to date.');
    return;
  }

  console.log(`Downloading ${result.info.version}...`);
  await applyUpdate(result.info);
  console.log(log.success(`Updated to ${result.info.version}. Restart to use the new version.`));
}

async function startupUpdateCheck(): Promise<void> {
  if (!isCompiledBinary()) return;

  try {
    const result = await checkForUpdate(pkg.version);

    if (result.error) {
      console.log(log.dim(`Update check failed: ${result.error}`));
      console.log(log.dim(`Check manually: ${RELEASES_PAGE}\n`));
      return;
    }

    if (!result.available || !result.info) return;

    const shouldUpdate = await withPrompt(() =>
      confirm({ message: `Update available (${result.latest}). Update now?`, theme: NO_PREFIX, default: true }),
    );
    if (!shouldUpdate) return;

    console.log('Downloading update...');
    await applyUpdate(result.info);
    console.log(log.success(`Updated to ${result.latest}. Please restart the app.`));
    process.exit(0);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.log(log.dim(`Update failed: ${msg}`));
    console.log(log.dim(`Download manually: ${RELEASES_PAGE}\n`));
  }
}

interface BookingSuccessInfo {
  className: string;
  classDate: string;
  classTime: string;
  clubName: string;
  accountName: string;
  result: BookingResult;
}

function displayBookingSuccess(info: BookingSuccessInfo): void {
  const durationStr = (info.result.durationMs / 1000).toFixed(1);
  const attempts = info.result.attempt === 1
    ? '1'
    : `${info.result.attempt} (took ${durationStr}s)`;

  console.log();
  console.log(log.celebration('🎉🎉🎉 BOOKING CONFIRMED! 🎉🎉🎉'));
  console.log();
  console.log(`❤️  Class:    ${log.className(info.className)} — ${info.classDate}, ${info.classTime}`);
  console.log(`❤️  Club:     ${info.clubName}`);
  console.log(`❤️  Account:  ${info.accountName}`);
  console.log(`❤️  Attempts: ${attempts}`);
  console.log();
  console.log(log.celebration('🎉 You\'re all set! See you there! ❤️'));
}

async function main() {
  enableQuitListener();
  await cleanupOldBinary();

  if (process.argv.includes('--update')) {
    await handleUpdate();
    return;
  }

  figlet.parseFont('ANSI Shadow', ansiShadow);
  const art = figlet.textSync('zdrofit auto', { font: 'ANSI Shadow' });
  console.log(log.info(art));
  console.log(`  ${log.dim(`v${pkg.version}`)}  ${log.warn('Please use responsibly. Do not abuse.')}\n`);

  await startupUpdateCheck();

  const client = new ZdrofitApiClient(BASE_URL);
  client.debug = process.argv.includes('--debug');
  const accountName = await authFlow(client);
  setSentryUser(accountName);

  const clubs = await client.getAvailableClubs();
  const clubArg = parseClubArg();

  let clubLoop = true;
  while (clubLoop) {
    let clubId: number;
    let clubName: string;

    if (clubArg) {
      clubId = clubArg;
      clubName = clubs.find(c => c.Id === clubArg)?.FullName ?? `Club ${clubArg}`;
      clubLoop = false;
    } else if (clubs.length === 1) {
      clubId = clubs[0].Id;
      clubName = clubs[0].FullName;
      console.log(`Club: ${log.info(clubName)}`);
      clubLoop = false;
    } else {
      console.log();
      const freshAccounts = await loadAccounts();
      const currentAccount = freshAccounts.find((a) => a.name === accountName);
      const favoriteClubIds = currentAccount?.favoriteClubIds ?? [];
      const currentEmail = currentAccount?.email ?? '';

      const clubResult = await withPrompt(() => clubSelect({
        message: '🏋️ Select club:',
        theme: NO_PREFIX,
        clubs,
        favoriteClubIds,
        onToggleFavorite: (id) => toggleFavoriteClub(currentEmail, id),
      }));

      if (clubResult === CLUB_BACK_VALUE) {
        quit();
      }

      clubId = clubResult as number;
      clubName = clubs.find(c => c.Id === clubId)!.FullName;
    }

    console.log('\nFetching classes...\n');
    const weeklyClasses = await client.getWeeklyClasses(clubId, 6);
    const all = flattenClasses(weeklyClasses)
      .filter((c) => new Date(c.StartTime).getTime() > Date.now());

    if (all.length === 0) {
      console.log('No upcoming classes found.');
      continue;
    }

    const classResult = await withPrompt(() => classSearch({ message: '🗓️  Pick a class:', theme: NO_PREFIX, classes: all, clubName }));

    if (classResult === CLASS_BACK_VALUE) {
      continue;
    }

    const classId = classResult as number;
    const chosen = all.find((c) => c.Id === classId)!;
    const dateStr = new Date(chosen.StartTime).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
    const timeStr = new Date(chosen.StartTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    console.log(`\nSelected: ${log.className(chosen.Name)} — ${dateStr} ${timeStr} [${chosen.Status}]\n`);

    const result = await scheduleAndBook(client, chosen, clubId, bookingCallbacks);

    if (result.status === 'AlreadyBooked') {
      continue;
    }

    displayBookingSuccess({
      className: chosen.Name,
      classDate: dateStr,
      classTime: timeStr,
      clubName,
      accountName,
      result,
    });

    process.exit(0);
  }
}

main().catch(async (error) => {
  if (error instanceof Error && error.name === 'ExitPromptError') {
    quit();
  }
  Sentry.captureException(error);
  await flushSentry();
  console.error(log.error(`Fatal error: ${error instanceof Error ? error.message : error}`));
  process.exit(1);
});
