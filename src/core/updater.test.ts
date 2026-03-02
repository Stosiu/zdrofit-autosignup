import { describe, it, expect } from 'vitest';
import { isNewerVersion } from './updater.js';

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
