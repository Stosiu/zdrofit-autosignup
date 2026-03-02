import { describe, it, expect, vi, beforeEach } from 'vitest';
import { toggleFavoriteClub, loadAccounts, saveAccount, deleteAccount } from './accounts.js';

vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
  writeFile: vi.fn(),
}));

import { readFile, writeFile } from 'node:fs/promises';

describe('loadAccounts', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns parsed accounts from file', async () => {
    const accounts = [{ email: 'a@b.com', password: 'x', token: 't', name: 'A' }];
    vi.mocked(readFile).mockResolvedValue(JSON.stringify(accounts));
    expect(await loadAccounts()).toEqual(accounts);
  });

  it('returns empty array when file does not exist', async () => {
    vi.mocked(readFile).mockRejectedValue(new Error('ENOENT'));
    expect(await loadAccounts()).toEqual([]);
  });

  it('returns empty array when file contains non-array', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ not: 'an array' }));
    expect(await loadAccounts()).toEqual([]);
  });
});

describe('saveAccount', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(writeFile).mockResolvedValue(undefined);
  });

  it('adds a new account', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify([]));
    await saveAccount({ email: 'a@b.com', password: 'x', token: 't', name: 'A' });

    const written = JSON.parse(vi.mocked(writeFile).mock.calls[0][1] as string);
    expect(written).toHaveLength(1);
    expect(written[0].email).toBe('a@b.com');
  });

  it('updates existing account by email', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify([
      { email: 'a@b.com', password: 'old', token: 'old', name: 'Old' },
    ]));
    await saveAccount({ email: 'a@b.com', password: 'new', token: 'new', name: 'New' });

    const written = JSON.parse(vi.mocked(writeFile).mock.calls[0][1] as string);
    expect(written).toHaveLength(1);
    expect(written[0].name).toBe('New');
  });
});

describe('deleteAccount', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(writeFile).mockResolvedValue(undefined);
  });

  it('removes account by email', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify([
      { email: 'a@b.com', password: 'x', token: 't', name: 'A' },
      { email: 'b@c.com', password: 'y', token: 'u', name: 'B' },
    ]));
    await deleteAccount('a@b.com');

    const written = JSON.parse(vi.mocked(writeFile).mock.calls[0][1] as string);
    expect(written).toHaveLength(1);
    expect(written[0].email).toBe('b@c.com');
  });
});

describe('toggleFavoriteClub', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(writeFile).mockResolvedValue(undefined);
  });

  it('adds a club to favorites when not present', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify([
      { email: 'a@b.com', password: 'x', token: 't', name: 'A' },
    ]));

    await toggleFavoriteClub('a@b.com', 42);

    const written = JSON.parse(vi.mocked(writeFile).mock.calls[0][1] as string);
    expect(written[0].favoriteClubIds).toEqual([42]);
  });

  it('removes a club from favorites when already present', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify([
      { email: 'a@b.com', password: 'x', token: 't', name: 'A', favoriteClubIds: [42, 99] },
    ]));

    await toggleFavoriteClub('a@b.com', 42);

    const written = JSON.parse(vi.mocked(writeFile).mock.calls[0][1] as string);
    expect(written[0].favoriteClubIds).toEqual([99]);
  });

  it('no-ops when account not found', async () => {
    vi.mocked(readFile).mockResolvedValue(JSON.stringify([
      { email: 'a@b.com', password: 'x', token: 't', name: 'A' },
    ]));

    await toggleFavoriteClub('nobody@b.com', 42);

    expect(writeFile).not.toHaveBeenCalled();
  });
});
