import pkg from '../../package.json' with { type: 'json' };

export const dynamic = 'force-static';

export function GET() {
  const content = `# zdrofit-autosignup

> Automated class booking CLI for Zdrofit gyms

## Overview

zdrofit-autosignup is a command-line tool that automates booking gym classes at Zdrofit fitness clubs in Poland. It monitors the 48-hour booking window and reserves your spot the instant registration opens.

## Version

${pkg.version}

## Platforms

- macOS (arm64)
- Windows (x64)

## Key Features

- Countdown timer that calculates the exact 48-hour booking window
- Instant booking the millisecond the window opens
- Interactive class search with date navigation and filtering
- Multi-account support with saved credentials
- Favorite clubs that persist across sessions
- Auto-update on startup
- Single compiled binary — no installation required

## How It Works

1. Authenticate — log in with Zdrofit credentials or pick a saved account
2. Pick a club — browse available clubs, star favorites
3. Search for classes — navigate by date, filter by name, see availability
4. Book — select a class, the app waits for the booking window and reserves your spot

## Privacy

Credentials are sent directly to the Zdrofit API over HTTPS. No third-party servers involved. Saved accounts stored locally in ~/.zdrofit-accounts.json.

## Links

- Website: https://zdrofit.stosiu.dev
- Download macOS: https://cdn.stosiu.dev/zdrofit-autosignup/v${pkg.version}/zdrofit-mac-v${pkg.version}.zip
- Download Windows: https://cdn.stosiu.dev/zdrofit-autosignup/v${pkg.version}/zdrofit-v${pkg.version}.exe
`;

  return new Response(content, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
