import { describe, it, expect, vi, beforeEach } from 'vitest';
import { toggleFavoriteClub } from './accounts.js';

vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
  writeFile: vi.fn(),
}));

import { readFile, writeFile } from 'node:fs/promises';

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
