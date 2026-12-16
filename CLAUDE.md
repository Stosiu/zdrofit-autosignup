# zdrofit-autosignup

AI-first developed utility. All code in this project is authored and maintained with Claude Code.

## Tech Stack

- Rust (edition 2024), Cargo workspace
- iced 0.14 for the desktop UI (tokio executor, wgpu/tiny-skia renderer, bundled Inter font)
- reqwest + serde for the Zdrofit ClientPortal API
- keyring for passwords and session tokens (macOS Keychain, Windows Credential Manager, Secret Service on Linux)
- wiremock for HTTP tests
- `website/` is a separate Next.js static site (npm)

## Project Structure

```
crates/zdrofit-core/      # no UI code
  src/client.rs           # ClientPortal HTTP client (login, identity, clubs, weekly classes, book)
  src/booking.rs          # wait-for-window + rapid-fire booking, reports BookingEvent over a channel
  src/schedule.rs         # flattening WeeklyClasses, Europe/Warsaw times, availability, countdown format
  src/session.rs          # JWT expiry and session state
  src/accounts.rs         # accounts.json metadata, keychain secrets, import of the old CLI file
  src/scheduled.rs        # scheduled.json: scheduled bookings per account, resumed after login
  src/search.rs           # club search: diacritic-insensitive partial match per word, highlight segments
  src/updater.rs          # latest.json check, download with SHA-256 check, in-place install (.app swap or binary self-replace)
  src/dev.rs              # debug-only env overrides (ZDROFIT_API_URL, ZDROFIT_PROFILE, ZDROFIT_MANIFEST_URL)
  tests/client.rs         # wiremock tests for client and booking
apps/desktop/             # iced app, binary name `zdrofit`
  src/main.rs             # state, messages, update
  src/view.rs             # screens
  src/theme.rs            # palette and widget styles
  src/icons.rs            # inline SVG icons
  src/screens.rs          # ignored test that renders every screen to target/screens with iced_test
  build.rs                # embeds the Windows .ico
  assets/icon/icon.svg    # source of every app icon (make icons)
  assets/                 # fonts, window icon (raw RGBA), macOS .icns, Windows .ico
dev/mock_server.py        # local mock of the Zdrofit API and update server for make dev
scripts/                  # bundle-macos.sh, icons.sh, Info.plist; Start Zdrofit.command and README.txt go into the zip only when the build is not signed
website/                  # landing page
```

## Architecture

- `zdrofit-core` holds all API interaction and domain logic; `apps/desktop` holds only UI state and rendering.
- Zdrofit `StartTime` values are naive Europe/Warsaw times; they are parsed with chrono-tz, never as local machine time.
- Booking window opens 48 hours before the class start (`schedule::BOOKING_WINDOW`). Rapid-fire attempts are spaced by a random 350–850 ms (`booking::RAPID_FIRE_PAUSE_MS`).
- Requests carry a Chrome User-Agent for the user's OS; the Chrome version is derived from the date (`client::chrome_major`), so it stays current without releases. It is stable per run, never rotated, because a session token whose browser changes between requests looks less like a browser.
- Waiting uses wall-clock checks in steps of at most 15 s, because a monotonic clock stops while the computer sleeps.
- `Clubs/GetAvailableClassesClubs` and `WeeklyClasses` answer without a session, so session validity is checked with `POST Auth/Login/Identity` (401 when the token is invalid).
- Auto-update runs only in release builds (or a debug build with `ZDROFIT_MANIFEST_URL`). It installs in the background and asks the user to restart; it never restarts on its own because a restart interrupts running bookings.
- Scheduled bookings are saved to `scheduled.json` and resumed when their account logs in again: still waiting resumes the wait, registration already open books at once, a class that has started is dropped.
- Cancelling follows the portal: `SummarizeBookingCancellation` first (its warnings, such as a late-cancellation fee, are shown for confirmation), then `CancelBooking`. `CanCancel: false` from `MyCalendar` disables it.
- The app reads the keychain only when an account is opened; account cards use `session_expires_at` from accounts.json. Every new ad-hoc signed build makes macOS ask once for keychain access.

## Commands

Use the Makefile (`make help`):

- `make dev` — run the app against `dev/mock_server.py` with the `dev` profile; never touches real accounts or keychain entries
- `make run` — run against the real Zdrofit API
- `make screens` — render every screen to `target/screens/*.png` headlessly; use this to check UI changes instead of driving a real window with the mouse
- `make test`, `make lint`, `make fmt`
- `make icons` — regenerate icons from `apps/desktop/assets/icon/icon.svg` (needs `resvg` and ImageMagick)
- `make app` — release `Zdrofit.app` in `target/macos`

When a UI change adds a screen or state, add it to `render_screens` in `apps/desktop/src/screens.rs`.

## Releasing

1. Bump `version` in `[workspace.package]` in `Cargo.toml` and commit to `main` (the website reads its version from there too)
2. Tag: `git tag v<version>` and push the tag
3. `.github/workflows/release.yml` builds macOS arm64 (`Zdrofit.app`), Windows x64 and Linux x64, publishes a GitHub Release with `SHA256SUMS.txt`, uploads to BunnyCDN and rewrites `latest.json`

The same workflow also builds (without publishing) on every push to `main` that touches Rust code or the workflow, so a tag build starts from a warm Rust cache. Release builds use no LTO: a larger binary in exchange for builds that reuse the cache.

The macOS app is signed with Developer ID and notarized when the `APPLE_CERTIFICATE` secret is set (with `APPLE_CERTIFICATE_PASSWORD`, `APPLE_API_KEY`, `APPLE_API_KEY_ID`, `APPLE_API_ISSUER`); without it the build is ad-hoc signed and the zip carries `Start Zdrofit.command` and `README.txt`.

## Conventions

- No comments in code
- `ApiError` is the typed error for API failures; `ApiError::is_already_booked` detects the `AlreadyBooked` code
