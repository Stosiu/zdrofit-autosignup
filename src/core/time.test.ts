import { describe, it, expect } from 'vitest';
import { formatCountdown, sleep } from './time.js';

describe('formatCountdown', () => {
  it('formats seconds only', () => {
    expect(formatCountdown(5000)).toBe('5s');
  });

  it('formats minutes and seconds', () => {
    expect(formatCountdown(125000)).toBe('2m 5s');
  });

  it('rounds up partial seconds', () => {
    expect(formatCountdown(1500)).toBe('2s');
  });

  it('handles exact minute boundary', () => {
    expect(formatCountdown(60000)).toBe('1m 0s');
  });

  it('handles zero', () => {
    expect(formatCountdown(0)).toBe('0s');
  });

  it('handles sub-second', () => {
    expect(formatCountdown(100)).toBe('1s');
  });
});

describe('sleep', () => {
  it('resolves after specified duration', async () => {
    const start = Date.now();
    await sleep(50);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });
});
