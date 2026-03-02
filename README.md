<p align="center">
  <img src=".github/hero.png" alt="zdrofit-autosignup" width="720" />
</p>

# zdrofit-autosignup

Automated class booking tool for [Zdrofit](https://zdrofit.pl/) gyms. Browse the weekly schedule, pick a class, and book it — or schedule an automatic booking that fires the moment registration opens.

## Table of Contents

- [Installation](#installation)
  - [macOS (Apple Silicon)](#macos-apple-silicon)
  - [Windows](#windows)
  - [Updating](#updating)
- [Usage](#usage)
  - [Tips](#tips)
- [Disclaimer](#disclaimer)
- [License](#license)

## Installation

### macOS (Apple Silicon)

1. Download `zdrofit-mac.zip` from the [latest release](https://github.com/Stosiu/zdrofit-autosignup/releases/latest)
2. Unzip the file — you'll get a folder with two files: `zdrofit-mac` and `Start Zdrofit.command`
3. Double-click **Start Zdrofit.command** to launch

> The `.command` script removes the macOS quarantine flag automatically, so you won't get a "developer cannot be verified" warning.

### Windows

1. Download `zdrofit.exe` from the [latest release](https://github.com/Stosiu/zdrofit-autosignup/releases/latest)
2. Double-click `zdrofit.exe` to launch

> Windows Defender may show a SmartScreen warning on first run. Click **More info** → **Run anyway**.

### Updating

The app checks for updates on startup. When a new version is available, it will ask if you want to update. You can also force an update check:

```
zdrofit-mac --update
```

## Usage

The app walks you through everything interactively:

1. **Log in** — enter your Zdrofit email and password (you can save it for next time)
2. **Pick your club** — select from your available Zdrofit clubs
3. **Browse classes** — scroll through the next 6 days of classes, type to search
4. **Book** — the app either books immediately or, if registration hasn't opened yet, waits until 6:00 AM Warsaw time on the class date and books automatically

### Tips

- Use arrow keys and type to search through the class list
- If you have multiple accounts, the app remembers them and lets you switch
- Saved accounts are stored locally in `~/.zdrofit-accounts.json`
- Press `Ctrl+C` at any time to exit

## Disclaimer

This project is provided strictly for **educational and personal research purposes**. It is an independent, non-commercial study of HTTP-based API interaction patterns and is not affiliated with, endorsed by, or associated with Zdrofit, Benefit Systems, or any of their subsidiaries.

The software performs only operations that are available to any authenticated user through the standard Zdrofit ClientPortal web interface — it does not bypass any authentication mechanisms, access restrictions, or security controls. No reverse engineering, decompilation, or circumvention of technological protection measures is involved.

**By using this software, you accept full responsibility for any consequences**, including but not limited to account suspension, termination, or any other action taken by Zdrofit or Benefit Systems against your account. The author provides no guarantees and assumes **no liability whatsoever** — whether for account restrictions, data loss, service disruption, or any other damages arising from the use of this tool. You use it entirely **at your own risk**.

Users are solely responsible for ensuring their use complies with applicable terms of service and local laws. If Zdrofit or any rights holder has concerns regarding this project, please open an issue and it will be addressed promptly.

**Use responsibly. Do not abuse.**

## License

[MIT](LICENSE)
