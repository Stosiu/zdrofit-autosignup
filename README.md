# zdrofit-autosignup

Desktop app for booking [Zdrofit](https://zdrofit.pl/) gym classes on macOS, Windows and Linux. Browse the weekly schedule, pick a class, and book it, or schedule a booking that goes through the moment registration opens.

> **Unofficial tool, use at your own risk.** It is not made or endorsed by Zdrofit. Bookings it makes are real bookings on your account, and Zdrofit's cancellation and no-show rules apply. Your password stays on your computer; there are no analytics, no tracking and no logs. See [Disclaimer](#disclaimer).

<p align="center">
  <img src="website/public/screens/04-schedule-today.webp" alt="The schedule of a club with bookable, waitlist and full classes" width="820" />
</p>
<p align="center">
  <img src="website/public/screens/07-bookings.webp" alt="My bookings with scheduled bookings and upcoming classes" width="820" />
</p>

## How It Works

1. **Log in** with your Zdrofit email and password, or pick a saved account
2. **Pick your club** — star the ones you use so they stay on top
3. **Browse classes** — switch between the next 7 days, search by class or trainer
4. **Book** — books immediately, or if registration hasn't opened yet, counts down and books the moment it does (48 hours before the class)
5. **Cancel** — cancel a class from **My bookings**; the app shows Zdrofit's warnings, such as a late-cancellation fee, and asks you to confirm

The session is checked when you pick an account and renewed automatically, including a minute before registration opens. When registration opens, the app asks for the spot every half second or so for up to three minutes.

Scheduled bookings run while the app is open and the computer is awake. They are saved, so if you close the app they continue the next time you open the same account; a class that has already started by then is dropped.

For more details, visit the website: **[zdrofit.stosiu.dev](https://zdrofit.stosiu.dev)**

## Download

| Platform | Download |
|----------|----------|
| macOS (Apple Silicon) | [zdrofit-mac.zip](https://cdn.stosiu.dev/zdrofit-autosignup/latest/zdrofit-mac.zip) |
| Windows (x64) | [zdrofit.exe](https://cdn.stosiu.dev/zdrofit-autosignup/latest/zdrofit.exe) |
| Linux (x64) | [zdrofit-linux.tar.gz](https://cdn.stosiu.dev/zdrofit-autosignup/latest/zdrofit-linux.tar.gz) |

The same files, with release notes and a `SHA256SUMS.txt`, are on the [Releases](https://github.com/Stosiu/zdrofit-autosignup/releases/latest) page. To check a download: `shasum -a 256 -c SHA256SUMS.txt --ignore-missing` (macOS) or `sha256sum -c SHA256SUMS.txt --ignore-missing` (Linux).

### macOS

1. Download and unzip `zdrofit-mac.zip`
2. Double-click **Start Zdrofit.command** the first time (see `README.txt` inside the zip)
3. Afterwards you can move `Zdrofit.app` to Applications and open it like any other app

> The app is not signed with an Apple Developer certificate. The `.command` script removes the quarantine flag so macOS lets it run.

### Windows

1. Download `zdrofit.exe`
2. Double-click to launch

> Windows Defender may show a SmartScreen warning on first run. Click **More info** → **Run anyway**.

### Linux

```
tar xzf zdrofit-linux.tar.gz && ./zdrofit
```

Saved passwords need a Secret Service provider (GNOME Keyring or KWallet).

### Updating

The app checks for a new version on startup and every 6 hours. It downloads and installs the update in the background (the download is checked against a SHA-256 sum from the release manifest) and then asks you to restart. If the automatic install fails, it links to the download page instead.

On macOS every update is a new unsigned build, so the system asks once more for access to the saved passwords in the keychain. Click **Always Allow**.

## Privacy & Security

This app runs entirely on your machine. Your credentials are **never sent to any external service** — they go directly to the official Zdrofit ClientPortal API, exactly as your browser would.

If you choose to remember an account, the password and session token are stored in the system keychain (macOS Keychain, Windows Credential Manager, Secret Service on Linux). Only the account name, email, favourite clubs and session expiry are kept in a plain file:

| OS | Path |
|----|------|
| macOS | `~/Library/Application Support/dev.stosiu.zdrofit/accounts.json` |
| Windows | `%APPDATA%\stosiu\zdrofit\config\accounts.json` |
| Linux | `~/.config/zdrofit/accounts.json` |

Scheduled bookings are kept next to it in `scheduled.json` (class, club and the time registration opens; no passwords).

Accounts saved by the old command-line version (`~/.zdrofit-accounts.json`) are imported on first launch. That old file is left in place; delete it once the import worked, as it holds passwords in plain text.

No data is collected: no analytics, no telemetry, no logs. The app does not write log files, and the booking activity it shows lives in memory only. Nothing leaves your computer except requests to Zdrofit and the update check, which downloads a public version file and sends nothing about you.

## Development

The app is written in Rust with [iced](https://iced.rs). It draws its own widgets with a bundled font, so it looks the same on macOS, Windows and Linux. Run `make help` for all commands:

| Command | What it does |
|---------|--------------|
| `make dev` | Runs the app against a local mock of the Zdrofit API with a separate `dev` profile, so your real accounts and keychain entries are never touched. Any email and password log in. |
| `make run` | Runs the app against the real Zdrofit API. |
| `make screens` | Renders every screen with sample data to `target/screens/*.png` without opening a window. |
| `make test`, `make lint`, `make fmt` | Tests, clippy and rustfmt. |
| `make icons` | Regenerates the macOS, Windows and in-app icons from `apps/desktop/assets/icon/icon.svg`. Needs `resvg` (`cargo install resvg`) and ImageMagick. |
| `make app` | Builds a release `Zdrofit.app` into `target/macos`. |

Debug builds read three environment variables, which release builds ignore: `ZDROFIT_API_URL` (API base URL), `ZDROFIT_PROFILE` (separate keychain service and config folder) and `ZDROFIT_MANIFEST_URL` (update manifest, which also turns on auto-update in a debug build).

## Disclaimer

This project is provided strictly for **educational and personal research purposes**. It is an independent, non-commercial study of HTTP-based API interaction patterns and is not affiliated with, endorsed by, or associated with Zdrofit, Benefit Systems, or any of their subsidiaries.

The software performs only operations that are available to any authenticated user through the standard Zdrofit ClientPortal web interface — it does not bypass any authentication mechanisms, access restrictions, or security controls. No reverse engineering, decompilation, or circumvention of technological protection measures is involved.

**By using this software, you accept full responsibility for any consequences**, including but not limited to account suspension, termination, or any other action taken by Zdrofit or Benefit Systems against your account. The author provides no guarantees and assumes **no liability whatsoever** — whether for account restrictions, data loss, service disruption, or any other damages arising from the use of this tool. You use it entirely **at your own risk**.

Users are solely responsible for ensuring their use complies with applicable terms of service and local laws. If Zdrofit or any rights holder has concerns regarding this project, please open an issue and it will be addressed promptly.

**Use responsibly. Do not abuse.**

## License

[MIT](LICENSE)
