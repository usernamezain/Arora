<div align="center">

# Arora

**Ultra-fast, voice-first AI desktop copilot for Windows, macOS, and Linux**
*Built by **Zain Ali** · Released under the MIT License*

<p align="center">
  <a href="https://whatsapp.com/channel/0029Vb9MLZzAjPXI20LtBQ3e"><img src="https://img.shields.io/badge/WhatsApp-Zain%20Ali%20Personal%20Channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Zain Ali Personal Channel" /></a>
  <a href="https://whatsapp.com/channel/0029VbBUVv35fM5eAnXw3w2D"><img src="https://img.shields.io/badge/WhatsApp-Mughal.Dev%20Channel-128C7E?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Mughal.Dev Channel" /></a>
</p>

> **Join our Channels:**
> - **Zain Ali (Personal Channel):** [Join on WhatsApp](https://whatsapp.com/channel/0029Vb9MLZzAjPXI20LtBQ3e) · [About & Channel Details](./ZAIN-ALI.md)
> - **Mughal.Dev Channel:** [Join on WhatsApp](https://whatsapp.com/channel/0029VbBUVv35fM5eAnXw3w2D) · [About & Daily Drops](./MUGHAL-DEV.md)

<p align="right">
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-0a84ff?style=flat-square" alt="Platforms" />
  <img src="https://img.shields.io/badge/Runtime-Electron%20%2B%20Node.js-2ea043?style=flat-square" alt="Electron" />
  <img src="https://img.shields.io/badge/AI-Gemini%20Live%20%7C%20OpenAI%20%7C%20Local-7c3aed?style=flat-square" alt="AI" />
  <img src="https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square" alt="License: MIT" />
</p>

**Docs:** [Speed & API Cost](./SPEED-AND-COST.md) · [Downloads](#download--installation) · [Auto-Updater](#auto-updater-check--installation) · [Contributing](./CONTRIBUTING.md) · [Security](./SECURITY.md) · [Analytics](./ANALYTICS.md) · [Zain Ali](./ZAIN-ALI.md) · [Mughal.Dev](./MUGHAL-DEV.md)

</div>

---

## Screenshots

<div align="center">

![Arora Home Window](./media/arora-home.jpg)

| Floating Pill Listening & Speech Card | Desktop Pill & Ambient Check-In |
| :---: | :---: |
| ![Arora Floating Bar Listening](./media/arora-listening.png) | ![Arora Desktop Floating Bar](./media/arora-desktop.jpg) |

</div>

---

## Architecture Overview

```mermaid
flowchart LR
    User["Voice / Typed Input"] --> Gate["Adaptive Noise Gate + Fast-Path Router"]
    Gate -->|"< 1ms Local Intent"| Actions["Files · Folders · Clipboard · Window Control"]
    Gate -->|"Natural Task"| Ctx["LiveContext Snapshot + 7-Day Memory"]
    Ctx --> AI["Gemini Live / OpenAI / OpenRouter / Local"]
    AI --> Exec["Terminal (Explorer CWD) · ROI OCR · GUI Input"]
    Exec --> Pill["Floating Bar + Top-Right Capture Pill"]
```

---

## Everything Arora Can Do

| Capability | Details |
| :--- | :--- |
| **Voice-First Live Control** | Real-time voice & vision with Gemini Live, OpenAI Realtime, OpenRouter, Ollama, and Whisper in English, Hindi, and Hinglish. |
| **Adaptive Noise Gate** | High-pass room-hum filter + dynamic RMS noise floor in `app/audio.js` with `320 ms` turn-end VAD for snappy responses. |
| **Floating Pill & Notch Mode** | Drag anywhere on screen, anchor Left / Center / Right, customize edge distance (`0–40px`), and switch between **Glass**, **Neon**, and **Flat** finishes. |
| **Snapshot Capture Pill** | Top-right interactive badge flashes `"Sent HH:MM:SS"` whenever a screen image is sent to AI, auto-collapses, and expands full snapshot history on click. |
| **Co-Pilot Mouse & Room-Talk Mute** | Move your mouse or switch browser tabs without pausing Arora (**Co-pilot mouse**), auto-mute room conversation while tasks run, or toggle mute with one click. |
| **Proactive Voice Check-Ins** | Context-aware ambient companion (`app/companion/`) nudges and speaks aloud via TTS after `45s` idle based on your active app or folder. |
| **Atomic File, Folder & Explorer Sync** | `create_file`, `create_folder`, `open_path`, and `run_command` automatically detect the topmost visible Windows File Explorer folder (Z-order + tab-aware) and reveal created items. |
| **7-Day Workspace Memory** | `app/memory/activity-journal.js` remembers created files, opened folders, and commands for 7 days (`recent_activity` recall). |
| **Terminal & Clipboard Tools** | Runs PowerShell/shell commands directly in your active folder (showing directory contents on error to prevent loops), plus instant `read_clipboard` and `write_clipboard`. |
| **Fast ROI OCR & Screen Recording** | Crops a `440×240` region around target hints for 5–10× faster `tesseract-wasm` matching, plus 4 Mbps `.webm` screen recording (`1–300s`) saved to `Videos/Arora/`. |
| **Multi-Key API Pool Rotation** | Rotates multiple Gemini API keys automatically on rate limits and displays remaining quota/cooldowns in Preferences. |

---

## Project Structure

```text
Arora/
├── app/
│   ├── companion/        # Proactive ambient check-in system
│   ├── context/          # LiveContext (active app, Explorer folder, journal summary)
│   ├── fastpath/         # <1ms local intent router (files, folders, clipboard, time)
│   ├── files/            # Atomic file/folder creation, opening, Explorer reveal
│   ├── memory/           # 7-day rolling ActivityJournal
│   ├── controls/         # Safety guard, cost classification, native UI maps
│   ├── capture-hud.js    # Top-right capture pill & timestamp history manager
│   ├── terminal-tools.js # Explorer CWD detection, PowerShell runner, clipboard & BFS search
│   ├── pointing.js       # ROI-cropped OCR & sliding-window phrase matching
│   └── main.js           # Electron main coordinator & IPC wiring
├── .github/workflows/    # Cross-platform CI & Release builds (Win, macOS, Linux)
├── test/                 # Node test runner suites
├── CONTRIBUTING.md       # Contribution & issue reporting guide
└── LICENSE               # MIT License (Zain Ali)
```

---

## Download & Installation

Download the latest pre-built installer for your platform directly from [**GitHub Releases**](https://github.com/usernamezain/Arora/releases/latest):

| Platform | Download | Install Instructions |
| :--- | :--- | :--- |
| **Windows (x64)** | [`Arora-Windows-Setup.exe`](https://github.com/usernamezain/Arora/releases/latest) · [`Portable .zip`](https://github.com/usernamezain/Arora/releases/latest) | Run the NSIS installer (`Arora-*-win-x64-Setup.exe`) and follow the 1-click wizard, or extract the `.zip` and launch `Arora.exe`. |
| **macOS (Apple Silicon)** | [`Arora-mac-arm64.dmg`](https://github.com/usernamezain/Arora/releases/latest) · [`.zip`](https://github.com/usernamezain/Arora/releases/latest) | Open the `.dmg`, drag **Arora** into **Applications**, and grant Accessibility & Microphone permissions on first launch. |
| **Linux (x64)** | [`Arora-linux-x64.AppImage`](https://github.com/usernamezain/Arora/releases/latest) · [`.tar.gz`](https://github.com/usernamezain/Arora/releases/latest) | Make executable (`chmod +x Arora-*.AppImage`) and run directly for automatic updates. |

> **Architecture Deep-Dive:** Curious how Arora keeps latency low without burning API credits? Read [SPEED-AND-COST.md](./SPEED-AND-COST.md).

---

## Auto-Updater Check & Installation

Arora includes a built-in, SHA-512 verified **Auto-Updater** (`app/updates.js`) powered by `electron-updater` and GitHub Releases (`usernamezain/Arora`):

1. **Automatic Background Check:** When **Automatic updates** is enabled (default), Arora checks GitHub Releases 30 seconds after launch and once every 24 hours.
2. **Manual Check & Install:** Open **Preferences → More → Updates**, toggle **Automatic updates**, or click **Check for updates now**.
3. **Verified Installation:** Every update is verified against the release's `latest*.yml` SHA-512 manifest before downloading and installing automatically on restart.

---

## Quick Start

```bash
git clone https://github.com/usernamezain/Arora.git
cd Arora
npm install
npm start
```

### Environment Variables
Create `.env` in `Arora/` (never commit secrets):

```env
GEMINI_API_KEY=your_gemini_key
```

### Run Tests

```bash
npm test
```

---

## Cross-Platform Builds (GitHub Actions)

The included [Release workflow](.github/workflows/release.yml) builds and publishes installers for **all major desktop platforms** when you push a version tag (e.g. `v0.6.0`) or trigger **Workflow Dispatch**:

| Platform | Target Artifacts |
| :--- | :--- |
| **Windows (x64)** | `Arora-Windows-Setup.exe`, `Arora-Windows-Portable.zip` |
| **macOS (Apple Silicon)** | `.dmg` disk image & `.zip` |
| **Linux (x64)** | `.AppImage` & `.tar.gz` |

---

## Keyboard Shortcuts

- **Open / Focus Arora**: Global shortcut (configurable in Preferences)
- **Stop Active Task**: `Esc`
- **Mute / Unmute Mic**: `Space` (or click the Mute button on the bar)

---

## Contributing & License

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development setup, architecture rules, and how to submit fixes or issues.

Released under the **MIT License** · Copyright © 2026 **Zain Ali**.
