# Security

Arora can see your screen and control your mouse and keyboard, so we take security seriously.

## Reporting a Security Issue

If you find a security vulnerability or sensitive issue, please **do not** open a public issue. Contact **Zain Ali** directly at **devmughal8@gmail.com** with steps to reproduce it, and we will respond as quickly as possible.

For general bugs or feature requests, feel free to open an issue at **https://github.com/usernamezain/Arora/issues**.

## How Arora Protects You

- Usage analytics requires explicit opt-in under **Activity**. Any analytics session runs in an isolated, sandboxed context without Node access, preload scripts, device permissions, or dashboard access.
- API keys are encrypted using your operating system's secure storage (`safeStorage`) and are never committed to this repository.
- Screen images and voice audio are sent only to the AI provider you configure, and only while an active session is running.
- Active file selections stay in memory; saved screenshots and WebM recordings remain locally on your device (`Pictures/Arora` and `Videos/Arora`).
- Arora validates every desktop action, shortcut, file path, and approval rule locally before execution. Text on screen is treated as untrusted data, never as instructions.
- The `"Hey Arora"` wake word is processed locally on Windows.
- Press `Esc` or click **Stop** at any time to immediately end an active session.
