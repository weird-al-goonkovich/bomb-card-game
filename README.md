# BOMB! — 8-Bit Retro Multiplayer Card Game

Real-time multiplayer card game built with an authoritative Node.js + Socket.IO rules engine, 8-bit retro neon React UI (zero Unicode emojis, 19 custom pixel-art SVGs), Electron desktop installers (Windows `.exe` & macOS `.dmg`), and Capacitor Android (`.apk`).

## Quick Play & Live Hosting (Web Version + Multiplayer Server)

This repository includes a `Dockerfile` and `render.yaml` Blueprint that hosts **both** the live Socket.IO multiplayer server and the playable **Web Version** on a single HTTPS URL:

- Health endpoint: `GET /health`
- Web version: `GET /`

## Local Development

```bash
npm install
npm run build:shared
npm run dev:server   # starts server on http://localhost:3001
npm run dev:client   # starts client on http://localhost:5173
npm test             # runs all 11 authoritative rules engine Vitest tests
```

## Multi-Platform Packaging

- **Windows (`.exe`)**: `npm --workspace=desktop run dist:win`
- **macOS (`.dmg`)**: `npm --workspace=desktop run dist:mac`
- **Android (`.apk`)**: `cd client && npx cap sync android && cd android && ./gradlew assembleDebug`
- **Automated Releases**: Push any `v*` tag to trigger `.github/workflows/release.yml`, which compiles and publishes `BOMB-Setup-Windows.exe`, `BOMB-macOS.dmg`, and `BOMB-Android.apk` to GitHub Releases.
