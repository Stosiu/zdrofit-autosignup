import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isNewerVersion, checkForUpdate, cleanupOldBinary, applyUpdate } from './updater.js';
import type { UpdateInfo } from './updater.js';

describe('isNewerVersion', () => {
  it('detects newer major version', () => {
    expect(isNewerVersion('1.0.0', 'v2.0.0')).toBe(true);
  });

  it('detects newer minor version', () => {
    expect(isNewerVersion('1.0.0', 'v1.1.0')).toBe(true);
  });

  it('detects newer patch version', () => {
    expect(isNewerVersion('1.0.0', 'v1.0.1')).toBe(true);
  });

  it('returns false for same version', () => {
    expect(isNewerVersion('1.0.0', 'v1.0.0')).toBe(false);
  });

  it('returns false for older version', () => {
    expect(isNewerVersion('2.0.0', 'v1.9.9')).toBe(false);
  });

  it('handles v-prefix on current version', () => {
    expect(isNewerVersion('v1.0.0', 'v1.0.1')).toBe(true);
  });

  it('handles no prefix on latest', () => {
    expect(isNewerVersion('1.0.0', '1.0.1')).toBe(true);
  });
});

describe('checkForUpdate', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns available:true when newer version exists', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        version: 'v2.0.0',
        downloads: { [process.platform]: 'https://example.com/zdrofit.exe' },
      }),
    } as Response);

    const result = await checkForUpdate('1.0.0');
    expect(result.available).toBe(true);
    expect(result.latest).toBe('v2.0.0');
    expect(result.info).toBeDefined();
    expect(result.info!.assetUrl).toBe('https://example.com/zdrofit.exe');
  });

  it('returns available:false when already on latest', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        version: 'v1.0.0',
        downloads: { [process.platform]: 'https://example.com/zdrofit.exe' },
      }),
    } as Response);

    const result = await checkForUpdate('1.0.0');
    expect(result.available).toBe(false);
  });

  it('returns available:false when no download for current platform', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        version: 'v2.0.0',
        downloads: { nosuchplatform: 'https://example.com/file' },
      }),
    } as Response);

    const result = await checkForUpdate('1.0.0');
    expect(result.available).toBe(false);
  });

  it('returns error on non-ok response', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      status: 500,
    } as Response);

    const result = await checkForUpdate('1.0.0');
    expect(result.available).toBe(false);
    expect(result.error).toContain('500');
  });

  it('returns error on network failure', async () => {
    vi.mocked(fetch).mockRejectedValue(new Error('network down'));

    const result = await checkForUpdate('1.0.0');
    expect(result.available).toBe(false);
    expect(result.error).toBe('network down');
  });

  it('detects zip assets', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        version: 'v2.0.0',
        downloads: { [process.platform]: 'https://example.com/zdrofit-mac.zip' },
      }),
    } as Response);

    const result = await checkForUpdate('1.0.0');
    expect(result.info!.isZip).toBe(true);
  });
});

describe('cleanupOldBinary', () => {
  it('does nothing on non-windows', async () => {
    // On macOS/Linux this is a no-op
    await expect(cleanupOldBinary()).resolves.toBeUndefined();
  });
});

vi.mock('node:fs/promises', () => ({
  rename: vi.fn().mockResolvedValue(undefined),
  unlink: vi.fn().mockResolvedValue(undefined),
  chmod: vi.fn().mockResolvedValue(undefined),
  mkdtemp: vi.fn().mockResolvedValue('/tmp/zdrofit-update-abc'),
  rm: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('node:child_process', () => ({
  execFile: vi.fn((_cmd: string, _args: string[], cb: (err: Error | null) => void) => cb(null)),
}));

vi.mock('node:stream/promises', () => ({
  pipeline: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('node:fs', () => ({
  createWriteStream: vi.fn().mockReturnValue({}),
}));

import { rename, unlink, chmod, mkdtemp, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';

function mockReadableStream(): ReadableStream {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('binary-data'));
      controller.close();
    },
  });
}

describe('applyUpdate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('downloads and replaces binary for non-zip asset on unix', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      body: mockReadableStream(),
    } as unknown as Response);

    const info: UpdateInfo = {
      version: '2.0.0',
      assetUrl: 'https://example.com/zdrofit-mac',
      isZip: false,
    };

    await applyUpdate(info);

    expect(fetch).toHaveBeenCalledWith(info.assetUrl, expect.objectContaining({
      headers: { 'User-Agent': 'zdrofit-autosignup' },
    }));
    expect(rename).toHaveBeenCalled();
    expect(chmod).toHaveBeenCalled();
    expect(rm).toHaveBeenCalled();
  });

  it('downloads, unzips, and replaces binary for zip asset', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      body: mockReadableStream(),
    } as unknown as Response);

    const info: UpdateInfo = {
      version: '2.0.0',
      assetUrl: 'https://example.com/zdrofit-mac.zip',
      isZip: true,
    };

    await applyUpdate(info);

    expect(execFile).toHaveBeenCalledWith(
      'unzip',
      expect.arrayContaining(['-o']),
      expect.any(Function),
    );
    expect(rename).toHaveBeenCalled();
    expect(chmod).toHaveBeenCalled();
  });

  it('cleans up temp directory even on download failure', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      status: 404,
      body: null,
    } as unknown as Response);

    const info: UpdateInfo = {
      version: '2.0.0',
      assetUrl: 'https://example.com/missing',
      isZip: false,
    };

    await expect(applyUpdate(info)).rejects.toThrow('Download failed');
    expect(rm).toHaveBeenCalledWith('/tmp/zdrofit-update-abc', { recursive: true });
  });
});
