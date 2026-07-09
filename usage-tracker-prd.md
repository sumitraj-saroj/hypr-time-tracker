# PRD: Linux Usage Tracker (Hyprland)

## 1. Overview
A local, privacy-first usage tracker for Linux (Hyprland/Wayland) that logs time spent per application and per website, with a simple dashboard to visualize where time goes. Built for personal use — no cloud, no accounts, runs entirely on the local machine.

## 2. Problem / Motivation
No good native usage trackers exist for Hyprland/Wayland (most rely on X11 tools like `xdotool`). The goal is to understand daily time allocation across apps and websites to identify productivity patterns and distractions.

## 3. Goals
- Automatically track active application usage in real time
- Automatically track active website (domain-level) usage in the browser
- Store data locally in a simple, queryable format
- Provide a simple visual breakdown of time spent (daily/weekly)
- Zero manual logging — fully passive tracking

## 4. Non-Goals (v1)
- No cloud sync, accounts, or multi-device support
- No mobile app
- No packaging/distribution (installer, AUR package, etc.)
- No idle-detection sophistication (basic "no focus change" is enough for v1)
- No support for X11 or non-Hyprland compositors

## 5. Users
Just me (single-user, single-machine tool).

## 6. Core Features

### 6.1 App Usage Tracking (Daemon)
- Background daemon listens to Hyprland's IPC socket (`socket2.sock`) for window focus change events
- On each focus change, closes the previous session and starts a new one
- Logs: app class/name, window title, start time, end time, duration

### 6.2 Website Usage Tracking (Browser Extension)
- Manifest V3 extension (Chrome/Brave compatible)
- Detects active tab's domain on tab switch / URL change
- Sends `{domain, timestamp}` events to a local HTTP endpoint exposed by the daemon
- Browser itself is also tracked as an "app" via the daemon; extension adds domain-level granularity within it

### 6.3 Storage
- Local SQLite database, single file
- Single core table: `sessions(id, type[app|site], name, category, start_time, end_time, duration)`

### 6.4 Analytics Dashboard
- Simple local web page served by the daemon
- Views:
  - Today's time breakdown (bar chart, per app/site)
  - This week's breakdown
  - Top 5 time sinks
- No auth needed (localhost only)

## 7. Tech Stack
- **Daemon:** Node.js + TypeScript
- **DB:** SQLite (`better-sqlite3` or native `node:sqlite`)
- **Browser extension:** Manifest V3, vanilla JS/TS
- **Dashboard:** Simple React or plain HTML/JS page served locally
- **IPC:** Hyprland Unix socket (`$XDG_RUNTIME_DIR/hypr/$HYPRLAND_INSTANCE_SIGNATURE/.socket2.sock`)

## 8. Success Criteria
- Daemon runs continuously without crashing over a full day of use
- App-level tracking is accurate to within a few seconds
- Website tracking correctly attributes time to domains, not just "browser"
- Dashboard clearly shows where the most time was spent, at a glance

## 9. Open Questions
- Categorization of apps/sites (e.g. "Work" vs "Distraction") — manual tagging or rule-based in v1?
- Should the daemon auto-start on login (systemd user service), or be run manually for v1?

## 10. Future Ideas (post-v1)
- Idle detection (pause tracking after N minutes of no input)
- Category-based rules and weekly reports
- systemd service for auto-start
- Export data (CSV/JSON)
