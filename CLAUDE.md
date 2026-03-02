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
  core/
    client.ts           # HTTP client for Zdrofit ClientPortal API
    client.test.ts      # Client tests (auth, login, clubs, classes, booking, headers)
    types.ts            # API types, AuthConfig, BookingError
    types.test.ts       # BookingError tests
    booking.ts          # scheduleAndBook orchestration (I/O-decoupled via callbacks)
    class.ts            # flattenClasses, isClassBookable
    class.test.ts       # Class filtering/bookability tests
    time.ts             # sleep, formatCountdown
  cli/
    main.ts             # Entry point — prompts, terminal I/O only
    accounts.ts         # Saved account persistence (~/.zdrofit-accounts.json)
    account-select.ts   # Custom Inquirer prompt for account selection
    class-search.ts     # Custom Inquirer prompt for class search with date navigation
    class-display.ts    # Terminal formatting helpers (status colors, table rows)
    log.ts              # Chalk-based colored logging
```

## Architecture

- `core/` contains all Zdrofit API interaction, domain logic, and updater — no terminal I/O
- `cli/` contains all interactive prompts and terminal output — no business logic
- `core/booking.ts` uses a `BookingCallbacks` interface to decouple I/O from orchestration
- `core/class.ts` handles class filtering and bookability checks
- `core/time.ts` handles Warsaw timezone calculations for booking windows
- `core/client.ts` wraps all Zdrofit ClientPortal HTTP endpoints
- Tests are colocated next to their source files
- Path aliases use `~/` mapped to `src/` (configured in tsconfig.json)

## Commands

- `npm start` — run the interactive CLI
- `npm test` — run all tests
- `npm run typecheck` — TypeScript type checking
- `npm run lint` — oxlint
- `npm run build` — compile single binary for current platform (requires Bun)
- `npm run build:mac` — cross-compile macOS arm64 binary
- `npm run build:windows` — cross-compile Windows x64 binary

## Releasing

Binaries are built by Bun's `--compile` flag, which bundles the entire app + runtime into a single executable. The GitHub Actions workflow at `.github/workflows/release.yml` handles this automatically.

To create a release:
1. Bump `version` in `package.json` to match the new tag (e.g., `"version": "1.1.0"`)
2. Commit and push to `main`
3. Tag the commit: `git tag v<version>` (e.g., `git tag v1.1.0`)
4. Push the tag: `git push origin v<version>`
5. The release workflow builds binaries, publishes a GitHub Release, and uploads to BunnyCDN

Output binaries: `dist/zdrofit-mac`, `dist/zdrofit.exe`

## Conventions

- All local imports use `~/` path alias
- Import extensions use `.js` (NodeNext module resolution)
- No default exports
- `BookingError` is the typed error for API booking failures
- Booking window opens 48 hours before the class start time (`BOOKING_WINDOW_MS`)
