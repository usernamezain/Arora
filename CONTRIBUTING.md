# Contributing to Arora

Thank you for helping improve **Arora**!

## Development Setup

1. **Prerequisites**:
   - Node.js 22+ / 24 LTS
   - Windows 10/11, macOS (Apple Silicon/Intel), or Linux (X11/Wayland)
2. **Install & Run**:
   ```bash
   git clone https://github.com/usernamezain/Arora.git
   cd Arora
   npm install
   npm start
   ```
3. **Run Automated Tests**:
   ```bash
   npm test
   ```

## Architecture Guidelines

Keep new features modular under dedicated folders inside `app/`:
- `app/companion/` — Ambient & proactive user check-ins
- `app/context/` — Desktop context snapshots & caching
- `app/fastpath/` — Instant local command/intent matchers
- `app/files/` — Safe file & folder operations
- `app/memory/` — Rolling activity persistence
- `app/controls/` — Action safety review & UI Automation guards

Avoid adding large standalone subsystems directly into `app/main.js`; create a clean module and wire only its lifecycle/IPC hooks in `main.js`.

## Reporting Bugs & Issues

When opening a GitHub Issue, please include:
1. **OS & Display Scale** (e.g., Windows 11 24H2, 125% DPI)
2. **Steps to Reproduce** (spoken or typed command)
3. **Terminal / DevLog Output** from `npm start` (redact any API keys)
4. **Expected vs. Actual Behavior**

## Pull Request Workflow (Required)

> **Strict Rule:** Do **not** push or commit directly to `main`. Every change **must** be developed on a dedicated new branch and submitted as a **Pull Request (PR)** for review and merge by the maintainer (**Zain Ali**).

1. Fork or clone the repository and create a new branch from `main`:
   ```bash
   git checkout -b feat/your-change-name
   ```
2. Make your changes and verify all tests pass (`npm test`).
3. Push your branch and open a **new Pull Request** targeting `main` on [GitHub](https://github.com/usernamezain/Arora/pulls):
   ```bash
   git push -u origin feat/your-change-name
   ```
4. Wait for maintainer review — **only the repository maintainer merges Pull Requests into `main`**.

## Pull Request Checklist

- [ ] Code passes syntax checks (`node -c`) on all modified files
- [ ] Unit tests added or updated in `test/` for bug fixes or new modules
- [ ] `npm test` passes with zero failures
- [ ] UI changes follow `app/tokens.css` variables and `ui.css` rules
- [ ] No API keys, `.env` files, or build artifacts (`dist/`) committed

## License

By contributing, you agree that your contributions will be licensed under the **MIT License** (Copyright © 2026 Zain Ali).
