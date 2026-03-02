import { describe, it, expect } from 'vitest';
import { isNewerVersion, selectAssetUrl } from './updater.js';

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

describe('selectAssetUrl', () => {
  const assets = [
    { name: 'zdrofit-mac.zip', browser_download_url: 'https://example.com/zdrofit-mac.zip' },
    { name: 'zdrofit.exe', browser_download_url: 'https://example.com/zdrofit.exe' },
  ];

  it('selects zip for darwin', () => {
    const result = selectAssetUrl(assets, 'darwin');
    expect(result).toEqual({
      version: '',
      assetUrl: 'https://example.com/zdrofit-mac.zip',
      isZip: true,
    });
  });

  it('selects exe for win32', () => {
    const result = selectAssetUrl(assets, 'win32');
    expect(result).toEqual({
      version: '',
      assetUrl: 'https://example.com/zdrofit.exe',
      isZip: false,
    });
  });

  it('returns null for unsupported platform', () => {
    expect(selectAssetUrl(assets, 'linux')).toBeNull();
  });

  it('returns null when no matching asset', () => {
    expect(selectAssetUrl([], 'darwin')).toBeNull();
  });
});
