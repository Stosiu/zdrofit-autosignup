let onData: ((data: Buffer) => void) | null = null;

export function enableQuitListener(): void {
  if (!process.stdin.isTTY || onData) return;

  onData = (data: Buffer) => {
    const ch = data.toString();
    if (ch === 'q' || ch === 'Q') {
      process.stdout.write('\nQuitting.\n');
      process.exit(0);
    }
    if (data[0] === 3) {
      process.exit(0);
    }
  };

  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.on('data', onData);
}

export function disableQuitListener(): void {
  if (!onData) return;
  process.stdin.removeListener('data', onData);
  process.stdin.setRawMode(false);
  process.stdin.pause();
  onData = null;
}

export async function withPrompt<T>(fn: () => Promise<T>): Promise<T> {
  disableQuitListener();
  try {
    return await fn();
  } finally {
    enableQuitListener();
  }
}
