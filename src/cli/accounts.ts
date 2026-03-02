import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

export interface SavedAccount {
  email: string;
  password: string;
  token: string;
  name: string;
  favoriteClubIds?: number[];
}

const ACCOUNTS_PATH = join(homedir(), '.zdrofit-accounts.json');

export async function loadAccounts(): Promise<SavedAccount[]> {
  try {
    const data = await readFile(ACCOUNTS_PATH, 'utf-8');
    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export async function saveAccount(account: SavedAccount): Promise<void> {
  const accounts = await loadAccounts();
  const idx = accounts.findIndex((a) => a.email === account.email);
  if (idx >= 0) {
    accounts[idx] = account;
  } else {
    accounts.push(account);
  }
  await writeFile(ACCOUNTS_PATH, JSON.stringify(accounts, null, 2), 'utf-8');
}

export async function toggleFavoriteClub(email: string, clubId: number): Promise<void> {
  const accounts = await loadAccounts();
  const account = accounts.find((a) => a.email === email);
  if (!account) return;

  const favs = account.favoriteClubIds ?? [];
  const idx = favs.indexOf(clubId);
  if (idx >= 0) {
    favs.splice(idx, 1);
  } else {
    favs.push(clubId);
  }
  account.favoriteClubIds = favs;
  await writeFile(ACCOUNTS_PATH, JSON.stringify(accounts, null, 2), 'utf-8');
}

export async function deleteAccount(email: string): Promise<void> {
  const accounts = await loadAccounts();
  const filtered = accounts.filter((a) => a.email !== email);
  await writeFile(ACCOUNTS_PATH, JSON.stringify(filtered, null, 2), 'utf-8');
}
