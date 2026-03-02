# zdrofit-autosignup

AI-first developed utility. All code in this project is authored and maintained with Claude Code.

## Tech Stack

- TypeScript + Node.js (ES modules)
- Vitest for testing
- oxlint for linting
- Native `fetch` API (no HTTP client dependencies)
- Inquirer for interactive prompts
- Chalk for terminal colors

## Project Structure

```
src/
  cli.ts              # Entry point — prompts, terminal I/O only
  api-client.ts       # HTTP client for Zdrofit ClientPortal API
  types.ts            # Shared type definitions
  services/
    booking.ts        # scheduleAndBook orchestration (I/O-decoupled via callbacks)
    class.ts          # flattenClasses, isClassBookable
    time.ts           # getWarsawOpeningTimeUTC, sleep, formatCountdown
  class-display.ts    # Terminal formatting helpers
  log.ts              # Chalk-based colored logging
  config.ts           # Config loading from env vars / CLI args
```

Business logic lives in `src/services/` as plain functions, decoupled from terminal I/O. The CLI wires `BookingCallbacks` for console output. Services are reusable from any entry point (API server, tests, etc.).

## Architecture

- `cli.ts` owns all interactive prompts and terminal output — no business logic
- `services/booking.ts` uses a `BookingCallbacks` interface to decouple I/O from orchestration
- `services/class.ts` handles class filtering and bookability checks
- `services/time.ts` handles Warsaw timezone calculations for booking windows
- `api-client.ts` wraps all Zdrofit ClientPortal HTTP endpoints
- Path aliases use `~/` mapped to `src/` (configured in tsconfig.json)

## Commands

- `npm start` — run the interactive CLI
- `npm test` — run all tests
- `npx vitest run src/unit.test.ts` — run unit tests only
- `npm run typecheck` — TypeScript type checking
- `npm run lint` — oxlint

## Conventions

- All local imports use `~/` path alias
- Import extensions use `.js` (NodeNext module resolution)
- No default exports
- `BookingError` is the typed error for API booking failures
- Booking window opens at 6:00 Warsaw time on the class date (`DEFAULT_OPEN_HOUR`)
