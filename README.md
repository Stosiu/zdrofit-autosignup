<p align="center">
  <img src=".github/hero.png" alt="zdrofit-autosignup" width="720" />
</p>

<p align="center">
  <a href="https://github.com/Stosiu/zdrofit-autosignup/releases/latest"><img src="https://img.shields.io/github/v/release/Stosiu/zdrofit-autosignup?style=flat-square&color=blue" alt="Latest Release"></a>
  <a href="https://github.com/Stosiu/zdrofit-autosignup/releases/latest"><img src="https://img.shields.io/github/downloads/Stosiu/zdrofit-autosignup/total?style=flat-square&color=green" alt="Downloads"></a>
  <a href="https://github.com/Stosiu/zdrofit-autosignup/actions"><img src="https://img.shields.io/github/actions/workflow/status/Stosiu/zdrofit-autosignup/release.yml?style=flat-square&label=build" alt="Build"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Stosiu/zdrofit-autosignup?style=flat-square" alt="License"></a>
</p>

# zdrofit-autosignup

Automated class booking tool for [Zdrofit](https://zdrofit.pl/) gyms. Browse the weekly schedule, pick a class, and book it — or schedule an automatic booking that fires the moment registration opens.

<p align="center">
  <video src="https://github.com/Stosiu/zdrofit-autosignup/raw/main/.github/demo.mp4" width="720" autoplay loop muted></video>
</p>

> **Can't see the video?** [Download it directly](.github/demo.mp4) or view it on the [GitHub repo page](https://github.com/Stosiu/zdrofit-autosignup).

## How It Works

1. **Log in** with your Zdrofit email and password
2. **Pick your club** from your available locations
3. **Browse classes** — scroll through the next 6 days, type to search
4. **Book** — books immediately, or if registration hasn't opened yet, waits and books automatically the moment it does

That's it. No config files, no scheduling — just run it and pick a class.

## Download

| Platform | Download |
|----------|----------|
| macOS (Apple Silicon) | [zdrofit-mac.zip](https://github.com/Stosiu/zdrofit-autosignup/releases/latest/download/zdrofit-mac.zip) |
| Windows | [zdrofit.exe](https://github.com/Stosiu/zdrofit-autosignup/releases/latest/download/zdrofit.exe) |

### macOS

1. Download and unzip `zdrofit-mac.zip`
2. Double-click **Start Zdrofit.command** to launch

> The `.command` script removes the macOS quarantine flag automatically, so you won't get a "developer cannot be verified" warning.

### Windows

1. Download `zdrofit.exe`
2. Double-click to launch

> Windows Defender may show a SmartScreen warning on first run. Click **More info** → **Run anyway**.

### Updating

The app checks for updates on startup. When a new version is available, it asks if you want to update. You can also force a check:

```
zdrofit-mac --update
```

## Privacy & Security

This app runs entirely on your machine. Your credentials are **never sent to any external service** — they go directly to the official Zdrofit ClientPortal API, exactly as your browser would.

If you choose to save your login, credentials are stored locally on your disk:

| OS | Path |
|----|------|
| macOS / Linux | `~/.zdrofit-accounts.json` |
| Windows | `C:\Users\<you>\.zdrofit-accounts.json` |

The app reuses your saved session between runs, so you don't have to log in every time. No data is collected, no analytics, no telemetry. Nothing leaves your computer except requests to Zdrofit.

## Tips

- Use arrow keys and type to filter the class list
- The app remembers multiple accounts and lets you switch between them
- Press `Ctrl+C` at any time to exit

## Disclaimer

This project is provided strictly for **educational and personal research purposes**. It is an independent, non-commercial study of HTTP-based API interaction patterns and is not affiliated with, endorsed by, or associated with Zdrofit, Benefit Systems, or any of their subsidiaries.

The software performs only operations that are available to any authenticated user through the standard Zdrofit ClientPortal web interface — it does not bypass any authentication mechanisms, access restrictions, or security controls. No reverse engineering, decompilation, or circumvention of technological protection measures is involved.

**By using this software, you accept full responsibility for any consequences**, including but not limited to account suspension, termination, or any other action taken by Zdrofit or Benefit Systems against your account. The author provides no guarantees and assumes **no liability whatsoever** — whether for account restrictions, data loss, service disruption, or any other damages arising from the use of this tool. You use it entirely **at your own risk**.

Users are solely responsible for ensuring their use complies with applicable terms of service and local laws. If Zdrofit or any rights holder has concerns regarding this project, please open an issue and it will be addressed promptly.

**Use responsibly. Do not abuse.**

## License

[MIT](LICENSE)
