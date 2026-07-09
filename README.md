# hypr-time-tracker

A local, privacy-first usage tracker for Linux (Hyprland/Wayland) that logs active application and website duration to SQLite, with both a local web dashboard and a terminal UI (TUI).

<!--
[SCREENSHOT/GIF PLACEHOLDER]
Include terminal screenshot showing the TUI running side-by-side with the daemon log output.
-->

## Features

- **App Tracking (Daemon):** Connects to Hyprland's `socket2.sock` to listen for active window focus events. Deduplicates events and skips empty workspaces.
- **Website Tracking (Extension):** Chrome/Brave compatible Manifest V3 extension reports active tab domain changes to the local daemon.
- **Single-Screen TUI:** Compact, 24-line terminal layout (`time-tracker`) rendering real-time bar charts of top apps/sites and horizontal stat breakdowns.
- **Web Dashboard:** A local dashboard served by the daemon at `http://localhost:9876/` showing today's and weekly breakdowns.
- **Crash Recovery:** Cleans up and logs durations for orphaned/unterminated sessions on startup.
- **Zero Cloud:** All data is stored locally on-disk in SQLite.

## Requirements

- **OS:** Linux running the Hyprland compositor
- **Runtime:** Node.js >= 22.5.0 (for native `node:sqlite` support) and npm
- **Browser:** Chrome, Brave, or any Chromium-based browser (for site tracking)

## Installation

1. Clone the repository and navigate into the root:
   ```bash
   git clone https://github.com/your-username/hypr-time-tracker.git
   cd hypr-time-tracker
   ```

2. Run the installation script to build the source code and link the CLI globally:
   ```bash
   ./install.sh
   ```

## Browser Extension Setup

1. Open your browser and navigate to `chrome://extensions`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** (top-left button).
4. Select the `extension/` folder inside this project directory.
5. The extension will automatically link up to the local daemon when active.

## Usage

Start the dashboard using the global command (it automatically boots the tracker daemon in the background if it isn't running):
```bash
time-tracker
```

### CLI Commands
- `time-tracker` - Starts the background daemon (if stopped) and launches the TUI dashboard.
- `time-tracker --status` - Verifies if the tracking daemon is running, showing its PID and uptime.
- `time-tracker --stop-daemon` - Gracefully terminates the running background daemon.

### Terminal UI Output Example
```text
  ╭──────────────────────────────────────────────────────────────────────────╮
  │  ⏱ TRACKER  T:Today   W:Week                   R:Ref Q:Quit │ ● RUNNING  │
  ╰──────────────────────────────────────────────────────────────────────────╯
  ┌──────────────────────────────────────────────────────────────────────────┐
  │  TOTAL: 34m 33s  APPS: 6  SITES: 5  TOP: com.mitchellh.g…                │
  └──────────────────────────────────────────────────────────────────────────┘
  ╭──────────────────────────────────────────────────────────────────────────╮
  │  🔥 TOP 3 TIME SINKS                                                     │
  │  com.mitchellh.ghostty ████████████████████████████████████████ 21m 59s  │
  │                                                                          │
  │  127.0.0.1             █████████ 5m 1s                                   │
  │                                                                          │
  │  zen                   ████ 2m 26s                                       │
  ╰──────────────────────────────────────────────────────────────────────────╯
```

## How It Works

The architecture consists of three local components:
1. **Daemon:** A Node.js background process connecting directly to the Hyprland Unix socket to track application focus changes. It exposes a local HTTP server at `http://127.0.0.1:9876` for API requests.
2. **SQLite Database:** A single file database stored at `~/.local/share/usage-tracker/usage.db` that logs start, end, and duration times of sessions.
3. **Clients:** The React-based TUI (`ink`) and the Chrome extension query and write to the local HTTP server endpoints.

## Project Structure

```text
├── daemon/         # Node.js daemon listening to Hyprland socket & SQLite persistence
├── dashboard/      # Static files for the local browser analytics dashboard
├── extension/      # Manifest V3 browser extension tracking domain focus
├── tui/            # Ink (React-based) command-line interface
├── install.sh      # Orchestrates compilation and global binary linking
└── .gitignore
```

## Known Limitations

- **compositor lock:** Wayland/Hyprland specific (relies on `$HYPRLAND_INSTANCE_SIGNATURE` socket).
- **No Idle Detection:** Session lengths are calculated purely on active window changes (will log overnight if focus is left on a window).
- **Manual Startup:** The daemon does not boot automatically on login (requires manually running `time-tracker` once or adding it to your startup config).

## Roadmap

- Add basic idle detection (pause session tracking after 5 minutes of no keyboard/mouse activity).
- Create a user systemd service template for optional auto-starting on login.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
