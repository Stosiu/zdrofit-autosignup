# zdrofit-autosignup

Automated class booking tool for [Zdrofit](https://zdrofit.pl/) gyms. Searches for available classes matching your criteria and books the first match automatically.

## How It Works

1. Authenticates with the Zdrofit ClientPortal API (via email/password or pre-generated JWT tokens)
2. Fetches the weekly class schedule for your configured club
3. Filters classes by name, time window, booking status, and available spots
4. Books the first matching class (or runs in dry-run mode to preview without booking)

## Setup

```bash
npm install
cp .env.example .env
```

Edit `.env` with your credentials and preferences:

| Variable | Description | Default |
|---|---|---|
| `ZDROFIT_EMAIL` | Login email (option 1) | - |
| `ZDROFIT_PASSWORD` | Login password (option 1) | - |
| `ZDROFIT_BEARER_TOKEN` | JWT bearer token (option 2, bypasses bot protection) | - |
| `ZDROFIT_COOKIE_TOKEN` | Cookie token (optional, used with bearer) | - |
| `ZDROFIT_CLUB_ID` | Club ID to search | `141` |
| `ZDROFIT_CLASS_NAME` | Class name substring to match | `Reformer` |
| `ZDROFIT_MIN_HOUR` | Earliest class hour (0-23) | `7` |
| `ZDROFIT_MAX_HOUR` | Latest class hour (0-23) | `20` |
| `ZDROFIT_DRY_RUN` | Preview without booking | `false` |

## Usage

Book a class:
```bash
npm run book
```

Dry run (find classes without booking):
```bash
npm run book:dry
```

Run E2E tests:
```bash
npm test
```

## CI/CD

A GitHub Actions workflow (`.github/workflows/e2e.yml`) runs E2E tests on a daily schedule and supports manual dispatch. Configure the required secrets in your repository settings.

## Tech Stack

- TypeScript + Node.js
- Vitest for E2E testing
- Native `fetch` API (no HTTP client dependencies)
