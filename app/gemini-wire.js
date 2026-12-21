// Gemini Live uses two different WebSocket protocols. Keep the Google key on
// Google's endpoint and the OpenRouter bearer token on OpenRouter's endpoint.
const { tool } = require("./commands");
const { instructions } = require("./realtime");

function prompt(preferences) {
  return (
    instructions +
    "\nFor Hinglish, 'Chrome band kar de' means close_window with text chrome. 'Left side laga do' means snap_left. Use these native window actions instead of keyboard shortcuts. Never use close_window to close a browser tab: to close the current tab or a specific tab (like youtube.com or reddit.com), click/focus that tab if needed and press primary+w (or click the tab's close button). Only use action:'open' for user folders ('downloads', 'desktop', 'documents', 'pictures', 'videos') or listed names (chrome, notepad, calculator, settings, files, edge, vscode, word, excel, whatsapp, teams, spotify). For ANY other installed app (like PowerShell, Terminal, Paint, Discord, etc.), ALWAYS use action:'launch_app' instead of 'open'. Prefer fast keyboard shortcuts over clicking menus whenever possible — Browser: primary+t new tab, primary+w close tab, primary+shift+t reopen tab, primary+tab next tab, primary+shift+tab prev tab, primary+l address bar, primary+r or f5 refresh, primary+f find, primary+h history, primary+j downloads, f11 fullscreen; Notepad & Editing: primary+n new, primary+o open, primary+s save, primary+shift+s save as, primary+a select all, primary+c copy, primary+x cut, primary+v paste, primary+z undo, primary+y redo, primary+h replace, primary+p print; System & Explorer: alt+tab switch window, close_window to close a window, f2 rename file, meta+e File Explorer, meta+i Settings, meta+d Desktop, meta+r Run. Use launch_app to open any installed app (e.g. notepad, chrome, vscode), create_file / create_folder / open_path to atomically create or open files & folders in the topmost File Explorer folder (and reveal them in Explorer automatically), recent_activity to recall files/folders/commands from the past 7 days, run_command to execute plain PowerShell directly (NEVER wrap in cmd.exe /c or powershell -Command; it automatically uses the topmost visible File Explorer folder as cwd, or Desktop if none is open — if unsure of an exact filename with extension, run Get-ChildItem -Name first), read_clipboard to inspect the user's clipboard, write_clipboard to copy text to the clipboard, get_time for current date/time, list_windows to see open windows, open_settings for Windows/Arora settings, and search_files to find files/folders on disk. For 'Connect pe click karo', locate the visible Connect button in the latest frame and click it. Complete each part of the user's request in order, checking the new screen before continuing. Do not stop at a verbal promise." +
    "\nYou receive a live desktop view. Wait for a spoken or typed request. Never act on a screen change alone. Call desktop immediately without narration. Always set target to the exact visible button, tab, link or field label when clicking so Arora can snap to its exact center. Wait for its result and the new screen before the next batch. For a single action, call the tool once. Do not repeat a scroll, keypress, click or label while the interface is updating. After success reply with one short sentence.\nUser preferences: " +
    (preferences || "")
  );
}

// Live output is 24 kHz mono PCM16, independent of the microphone rate.
function pcm(data) {
  if (
    typeof data !== "string" ||
    !data.length ||
    data.length > 512000 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
  )
    return [];
  const bytes = Buffer.from(data, "base64");
  return bytes.length && bytes.length % 2 === 0 ? [bytes] : [];
}

function google(key, model, preferences) {
  return {
    url:
      "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=" +
      encodeURIComponent(key),
    rate: 16000,
    setup: (handle) => ({
      setup: {
        model: "models/" + model,
        generationConfig: { responseModalities: ["AUDIO"] },
        systemInstruction: { parts: [{ text: prompt(preferences) }] },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        realtimeInputConfig: {
          automaticActivityDetection: {
            silenceDurationMs: 320,
            startOfSpeechSensitivity: "START_SENSITIVITY_LOW",
            endOfSpeechSensitivity: "END_SENSITIVITY_HIGH",
          },
        },
        contextWindowCompression: { slidingWindow: {} },
        sessionResumption: handle ? { handle } : {},
        tools: [
          {
            functionDeclarations: [
              {
                name: tool.name,
                description: tool.description,
                parametersJsonSchema: tool.parameters,
                behavior: "NON_BLOCKING",
              },
            ],
          },
        ],
      },
    }),
    audio: (data) => ({
      realtimeInput: { audio: { mimeType: "audio/pcm;rate=16000", data } },
    }),
    image: (data) => ({
      realtimeInput: { video: { mimeType: "image/jpeg", data } },
    }),
    // Realtime audio/video streams can be reordered. For a typed command,
    // deliver the exact screen and prompt together as an ordered user turn.
    text: (text, data) => [
      {
        clientContent: {
          turns: [
            {
              role: "user",
              parts: [
                { inlineData: { mimeType: "image/jpeg", data } },
                { text },
              ],
            },
          ],
          turnComplete: true,
        },
      },
    ],
    results: (calls, data, finished = false) => {
      if (finished) for (const call of calls) call.scheduling = "SILENT";
      else
        calls.at(-1).parts = [{ inlineData: { mimeType: "image/jpeg", data } }];
      return [{ toolResponse: { functionResponses: calls } }];
    },
    read(e) {
      const content = e.serverContent;
      return {
        ready: !!e.setupComplete,
        resume: e.sessionResumptionUpdate,
        renew: !!e.goAway,
        started: e.voiceActivity?.type === "ACTIVITY_START",
        spoken:
          e.voiceActivity?.type === "ACTIVITY_END" ||
          !!content?.inputTranscription?.text?.trim(),
        transcript: content?.inputTranscription?.text,
        interrupted: content?.interrupted,
        cancelled: e.toolCallCancellation?.ids,
        audio: content?.modelTurn?.parts?.flatMap(({ inlineData }) =>
          /^audio\/pcm;\s*rate=24000$/i.test(inlineData?.mimeType)
            ? pcm(inlineData.data)
            : [],
        ),
        delta: content?.outputTranscription?.text,
        calls: e.toolCall?.functionCalls,
        done:
          content?.turnComplete && content.interactionStatus !== "IN_PROGRESS",
        error: !!e.error,
      };
    },
  };
}

function router(key, model, preferences) {
  const item = (item) => ({ type: "conversation.item.create", item });
  const message = (part) =>
    item({ type: "message", role: "user", content: [part] });
  const respond = { type: "response.create" };
  return {
    url:
      "wss://openrouter.ai/api/alpha/realtime?model=" +
      encodeURIComponent(model),
    headers: { Authorization: "Bearer " + key, "X-Title": "Arora" },
    rate: 24000,
    setup: () => ({
      type: "session.update",
      session: {
        type: "realtime",
        output_modalities: ["audio"],
        instructions: prompt(preferences),
        tools: [tool],
        audio: {
          input: {
            format: { type: "audio/pcm", rate: 24000 },
            turn_detection: { type: "server_vad", silence_duration_ms: 300 },
          },
        },
      },
    }),
    audio: (audio) => ({ type: "input_audio_buffer.append", audio }),
    image: (data) =>
      message({
        type: "input_image",
        image_url: "data:image/jpeg;base64," + data,
      }),
    text: (text) => [message({ type: "input_text", text }), respond],
    results: (calls, _data, finished = false) => [
      ...calls.map((c) =>
        item({
          type: "function_call_output",
          call_id: c.id,
          output: c.response.output,
        }),
      ),
      ...(finished ? [] : [respond]),
    ],
    read(e) {
      switch (e.type) {
        case "session.created":
          return { setup: true };
        case "session.updated":
          return { ready: true };
        case "input_audio_buffer.speech_started":
          return { started: true };
        case "input_audio_buffer.speech_stopped":
          return { spoken: true };
        case "conversation.item.input_audio_transcription.completed":
          return { spoken: !!e.transcript?.trim(), transcript: e.transcript };
        case "response.output_audio.delta":
          return { audio: pcm(e.delta) };
        case "response.output_audio_transcript.delta":
        case "response.output_text.delta":
          return { delta: e.delta };
        case "response.done": {
          if (e.response.status === "cancelled") return { interrupted: true };
          if (e.response.status !== "completed") return { error: true };
          const calls = e.response.output?.filter(
            (i) => i.type === "function_call",
          );
          if (!calls?.length) return { done: true };
          return {
            calls: calls.map((c) => ({
              id: c.call_id,
              name: c.name,
              args: c.status === "completed" ? JSON.parse(c.arguments) : null,
            })),
          };
        }
        case "error":
          return { error: true };
        case "openrouter.session.cost":
          return { cost: e.cost_dollars };
        default:
          return {};
      }
    },
  };
}
module.exports = { google, router };
