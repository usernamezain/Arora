<div align="center">

# Speed, Latency & API Cost Architecture

**How Arora achieves ultra-fast desktop control without burning your API credits — and how we're scaling it further over time**

<p align="center">
  <img src="https://img.shields.io/badge/Local%20Fast--Path-%3C%202ms-2ea043?style=flat-square" alt="Local Fast Path" />
  <img src="https://img.shields.io/badge/Local%20API%20Cost-%240.00-0a84ff?style=flat-square" alt="Zero API Cost" />
  <img src="https://img.shields.io/badge/Architecture-Hybrid%20Edge%20%2B%20Cloud-7c3aed?style=flat-square" alt="Hybrid Architecture" />
</p>

[← Back to README](./README.md)

</div>

---

## 1. The Core Problem: Why "Skydive-Speed" AI Agents Cost So Much

A common question is: *"Why not make the AI stream the screen at high FPS and act instantaneously like a human on every single task?"*

In practice, pushing a pure cloud-AI desktop agent to "skydive" speeds runs into five hard economic and technical walls:

| Bottleneck | What Happens Under the Hood | Impact |
| :--- | :--- | :--- |
| **1. Continuous Vision Streaming** | Sending full-resolution (`1080p`/`4K`) screenshots every 300–500ms converts every second of idle or active control into thousands of image tokens. | **Massive token burn** even for simple clicks. |
| **2. Pre/Post Action Verification** | To avoid misclicks, a pure-vision agent must capture *before* acting, predict coordinates, act, then capture *after* to verify focus and UI state. | **2×–3× API calls** per single click or keystroke. |
| **3. Dual Live Streams (Voice + Vision)** | Keeping a live audio WebSocket (Gemini Live / Realtime) open while streaming high-frequency screen frames doubles bandwidth and session token rates. | **Rapid quota exhaustion** on personal keys. |
| **4. Frontier Model Pricing** | Small/cheap models often misread dense Windows UIs or small icons; accurate vision models cost significantly more per million input tokens. | **High cost per task** at scale. |
| **5. RPM & TPM Rate Limits** | Rapid-fire loops hit provider Requests-Per-Minute (RPM) and Tokens-Per-Minute (TPM) ceilings within seconds, causing sudden stalls or retries. | **429 throttles** break the "instant" feel. |

---

## 2. Visual Comparison: Pure-Vision Loop vs. Arora Hybrid Architecture

Instead of forcing an expensive cloud model to do everything from scratch on every frame, **Arora splits the brain**: deterministic tasks run locally in milliseconds at **$0 cost**, while cloud AI is reserved for genuine reasoning and ambiguous UIs.

```mermaid
flowchart TD
    User(["User Voice / Typed Command"]) --> Router{"Arora Fast-Path Router\n(< 1ms Local Triage)"}

    subgraph Naive["Traditional Pure-Vision Agent (High Cost / Rate-Limited)"]
        direction TB
        N1["Capture Full Screen"] --> N2["Upload Image to Cloud LLM"]
        N2 --> N3["Wait for Coordinates"]
        N3 --> N4["Click / Type"]
        N4 --> N5["Re-capture Screen to Verify"]
        N5 -->|"Repeat every step"| N1
    end

    subgraph AroraLocal["Arora Edge Fast-Path ($0 API Cost · < 2ms)"]
        direction TB
        L1["App Indexer\n(Installed EXEs & Store Apps)"]
        L2["Native File & Folder Ops\n(Active Explorer CWD)"]
        L3["OS Shortcuts & Window Control\n(Ctrl+S, Ctrl+T, Alt+Tab, etc.)"]
        L4["Native UIA / Accessibility Tree\n(Exact Control Bounds)"]
    end

    subgraph AroraCloud["Arora Smart Cloud Path (Minimal Tokens)"]
        direction TB
        C1["LiveContext + ROI Cropped View"]
        C2["Key-Pool Rotator\n(Multi-Key RPM/TPM Balancing)"]
        C3["Gemini Live / OpenAI / Local VLM"]
        C1 --> C2 --> C3
    end

    Router -->|"Known App, File, Folder, Shortcut"| AroraLocal
    Router -->|"Complex / Visual / Multi-App Task"| AroraCloud

    AroraLocal --> Done(["Instant Execution"])
    AroraCloud --> Done
```

---

## 3. How Arora Solves Speed vs. Cost Today

Arora already implements several optimizations in the codebase to stay fast without draining API keys:

1. **Local Fast-Path Intent Routing (`app/fastpath/intent-router.js`)**
   - Common intents (opening apps, switching windows, folder navigation, clipboard actions, standard shortcuts) are intercepted *before* hitting a cloud LLM round-trip.
2. **`<2ms` Installed App Indexer (`app/app-index.js`) & File Search (`app/file-search.js`)**
   - Indexes installed desktop executables and Store apps locally so launching an app requires **zero screenshots** and **zero vision tokens**.
3. **Native Windows UI Automation + ROI OCR (`app/controls/windows.js`)**
   - Queries exact button/input bounding boxes from the OS accessibility tree instead of guessing pixel coordinates from raw screenshots alone.
4. **Multi-API Key Rotation (`app/key-pool.js`)**
   - Supports rotating multiple API keys automatically so heavy sessions don't crash into a single key's RPM/TPM limit.
5. **Local / Free Model Support (`app/local-vision.js`, `app/minicpm.js`, Ollama)**
   - Users can offload vision or reasoning to local models on their own hardware for **$0 cloud cost**.

### How This Helps You

- **Instant feel where it matters:** Opening apps, creating files/folders, and pressing shortcuts happen in milliseconds instead of waiting 2–4 seconds for a cloud round-trip.
- **Dramatically lower token bills:** Fewer full-screen vision calls means your API key lasts much longer.
- **Fewer stalls & 429 errors:** Offloading local steps and rotating keys keeps sessions smooth under heavy use.
- **Better privacy:** Local fast-path actions never upload your screen to external servers.

---

## 4. Future Roadmap: Solving This Step-by-Step Over Time

To reach true **"skydive-speed"** across *all* tasks — without requiring an expensive enterprise API plan — Arora's architecture is designed to evolve across four clear phases:

```mermaid
flowchart LR
    P1["Phase 1: Today\nHybrid Fast-Path\n• Local App & File Ops\n• Native UIA Bounds\n• Multi-Key Pool"] --> P2["Phase 2: Near-Term\nDelta & ROI Vision\n• Send Changed Regions Only\n• Adaptive FPS Throttling\n• Prompt/Context Caching"]
    P2 --> P3["Phase 3: Mid-Term\nZero-Token Replay\n• Record UIA Workflows Once\n• Replay Locally at 0 Cost\n• Fallback to AI Only on Drift"]
    P3 --> P4["Phase 4: Long-Term\nOn-Device Vision Brain\n• Local Quantized VLM\n• Sub-200ms Grounding\n• Cloud Only for Deep Planning"]
```

### Phase Breakdown

- **Phase 1 — Hybrid Fast-Path *(Live Now)***
  - Deterministic actions run locally; complex tasks use key-pool rotation and UIA-assisted targeting.
- **Phase 2 — Delta Frames & Adaptive FPS *(Near-Term)***
  - Instead of sending a full `1920×1080` image every step, only crop and stream the **active window or changed pixel region (ROI)**.
  - Drop capture rate automatically when the screen is static, and burst only during active UI transitions.
- **Phase 3 — Semantic Workflow Caching & Zero-Token Replay *(Mid-Term)***
  - When Arora solves a multi-step task once (e.g., exporting a report or navigating a specific app flow), save the **verified UIA control sequence** locally.
  - Next time you ask, replay it locally at native speed with **$0 API cost** — waking the cloud AI only if the UI layout changed.
- **Phase 4 — On-Device Small Vision-Language Models *(Long-Term)***
  - Run a lightweight, quantized local VLM (e.g., MiniCPM-V / Edge VLM) purely for **screen grounding ("where is the button?")** at sub-200ms latency.
  - Reserve cloud frontier models strictly for high-level multi-step reasoning, giving you **skydive speed at near-zero marginal cost**.

---

<div align="center">

*Maintained by **Zain Ali** · [GitHub Repo](https://github.com/usernamezain/Arora) · [Mughal.Dev Channel](https://whatsapp.com/channel/0029VbBUVv35fM5eAnXw3w2D)*

</div>
