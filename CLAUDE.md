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
  src/updater.rs          # latest.json manifest check
  tests/client.rs         # wiremock tests for client and booking
apps/desktop/             # iced app, binary name `zdrofit`
  src/main.rs             # state, messages, update
  src/view.rs             # screens
  src/theme.rs            # palette and widget styles
  src/icons.rs            # inline SVG icons
  assets/                 # fonts, window icon (raw RGBA), macOS .icns
scripts/                  # macOS bundle Info.plist, Start Zdrofit.command, README.txt for the zip
website/                  # landing page
```

## Architecture

- `zdrofit-core` holds all API interaction and domain logic; `apps/desktop` holds only UI state and rendering.
- Zdrofit `StartTime` values are naive Europe/Warsaw times; they are parsed with chrono-tz, never as local machine time.
- Booking window opens 48 hours before the class start (`schedule::BOOKING_WINDOW`).
- Waiting uses wall-clock checks in steps of at most 15 s, because a monotonic clock stops while the computer sleeps.
- `Clubs/GetAvailableClassesClubs` and `WeeklyClasses` answer without a session, so session validity is checked with `POST Auth/Login/Identity` (401 when the token is invalid).
- The app reads the keychain only when an account is opened; account cards use `session_expires_at` from accounts.json. Every new ad-hoc signed build makes macOS ask once for keychain access.

## Commands

- `cargo run -p zdrofit-desktop` — run the app
- `cargo test --workspace` — run all tests
- `cargo clippy --workspace --all-targets -- -D warnings` — lint
- `cargo fmt --all` — format

## Releasing

1. Bump `version` in `[workspace.package]` in `Cargo.toml` and commit to `main` (the website reads its version from there too)
2. Tag: `git tag v<version>` and push the tag
3. `.github/workflows/release.yml` builds macOS arm64 (`Zdrofit.app` plus a bare `zdrofit-mac` binary, ad-hoc signed), Windows x64 and Linux x64, publishes a GitHub Release, uploads to BunnyCDN and rewrites `latest.json`

The bare `zdrofit-mac` in the macOS zip exists so the old TypeScript CLI (≤ 1.9.8) can update itself: its updater unzips the archive and replaces itself with `zdrofit-mac`.

## Conventions

- No comments in code
- `ApiError` is the typed error for API failures; `ApiError::is_already_booked` detects the `AlreadyBooked` code
