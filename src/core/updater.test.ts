import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isNewerVersion, checkForUpdate, cleanupOldBinary } from './updater.js';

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
