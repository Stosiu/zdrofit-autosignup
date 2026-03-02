<p align="center">
  <img src=".github/hero.png" alt="zdrofit-autosignup" width="720" />
</p>

# zdrofit-autosignup

Automated class booking tool for [Zdrofit](https://zdrofit.pl/) gyms. Interactive CLI for browsing and booking classes, with a scheduled booking mode that waits for the registration window to open and rapid-fire books.

## How It Works

1. Authenticates with the Zdrofit ClientPortal API (email/password prompted interactively)
2. Selects your club (auto-selects if only one, or pass `--club=<id>`)
3. Fetches the weekly class schedule and presents a searchable list
4. Books immediately if the class is open, or schedules a timed booking attempt that waits for the registration window (6:00 Warsaw time on class date) and rapid-fires booking requests

## Setup

```bash
npm install
```

## Usage

```bash
npm start
```

The CLI will:
1. **Authenticate** — prompts for email and password
2. **Select club** — picks from your available clubs (skip with `--club=<id>`)
3. **Browse classes** — searchable list of all classes for the next 6 days
4. **Book** — if the class is already bookable, books immediately. Otherwise waits for the booking window to open, then attempts rapid-fire booking for up to 3 minutes.

### Tests

```bash
npm test                           # all tests
npx vitest run src/unit.test.ts    # unit tests only
```
