const goodbyes = [
  'Bye! 👋 May your squats be deep and your rest days guilt-free.',
  'Later! 💪 Remember: skipping leg day is not a personality trait.',
  'See ya! 🏃 Your muscles will miss you more than you think.',
  'Peace out! 🧘 Stretching counts as a workout. I said what I said.',
  'Adios! 🔥 Go crush it — or crush a pizza. Both valid.',
  'Ciao! 🏋️ The only bad workout is the one you... wait, you\'re leaving?',
  'Bye! 🥤 Stay hydrated. Yes, coffee counts. Probably.',
  'Catch you later! 💪 Your future self is already thanking you.',
  'Off you go! 🎽 Remember: sore today, strong tomorrow, snacking tonight.',
  'Toodles! 🏆 You\'re already lapping everyone on the couch.',
];

export function quit(): never {
  process.stdout.write('\x1B[2K\x1B[0G');
  console.log(`\nUser requested exit.\n${goodbyes[Math.floor(Math.random() * goodbyes.length)]}\n`);
  process.exit(0);
}

let onData: ((data: Buffer) => void) | null = null;

export function enableQuitListener(): void {
  if (!process.stdin.isTTY || onData) return;

  onData = (data: Buffer) => {
    const ch = data.toString();
    if (ch === 'q' || ch === 'Q' || data[0] === 3) {
      quit();
    }
  };

  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.on('data', onData);
}

function disableQuitListener(): void {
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
