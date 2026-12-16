import { DOWNLOADS, REPO_URL, SITE_URL, VERSION } from '../content';

export const dynamic = 'force-static';

export function GET() {
  const body = `# Zdrofit Auto

> A free desktop app that books Zdrofit gym classes the second registration opens.

## Overview

Zdrofit Auto is an unofficial desktop app for members of Zdrofit fitness clubs in Poland. Zdrofit opens registration for a class 48 hours before it starts. You pick a class in the app; it waits for that moment, renews your session a minute before, then requests a spot every 500 ms for up to 3 minutes.

## Version

${VERSION}

## Platforms

- macOS (Apple Silicon)
- Windows (x64)
- Linux (x64)

## Features

- Club schedule by day, with free spots and booking status
- Book now, or schedule a booking for when registration opens; several can wait at once
- My bookings: booked classes, waitlist places and scheduled bookings
- Several Zdrofit accounts, favourite clubs
- In-app updates checked against a SHA-256 sum

## Privacy

Passwords and sessions are stored in the system keychain. The app talks only to Zdrofit over HTTPS. No server of ours, no analytics, no tracking, no logs. Use at your own risk: the app is not made or endorsed by Zdrofit.

## Links

- Website: ${SITE_URL}
- Source code: ${REPO_URL}
- Download macOS: ${DOWNLOADS.mac}
- Download Windows: ${DOWNLOADS.windows}
- Download Linux: ${DOWNLOADS.linux}
`;

  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
