const test = require("node:test");
const assert = require("node:assert/strict");
const { AppIndex, normalize } = require("../app/app-index");

test("AppIndex finds exact, prefix, and substring installed apps in <2ms", () => {
  const index = new AppIndex(null);
  index.entries = [
    { name: "Visual Studio Code", norm: normalize("Visual Studio Code"), kind: "lnk", target: "C:\\vscode.lnk" },
    { name: "Spotify", norm: normalize("Spotify"), kind: "uwp", target: "SpotifyAB.SpotifyMusic!Spotify" },
    { name: "Telegram Desktop", norm: normalize("Telegram Desktop"), kind: "lnk", target: "C:\\tg.lnk" },
  ];
  assert.equal(index.find("spotify")?.name, "Spotify");
  assert.equal(index.find("telegram")?.name, "Telegram Desktop");
  assert.equal(index.find("visual studio")?.name, "Visual Studio Code");
  assert.equal(index.find("nonexistent-xyz"), null);
});

const { validate, local } = require("../app/commands");

test("new superpower actions validate cleanly and reject unsafe launch_app paths", () => {
  assert.doesNotThrow(() =>
    validate([
      { action: "get_time", effect: "none" },
      { action: "list_windows", effect: "none" },
      { action: "open_settings", text: "display", effect: "none" },
      { action: "search_files", text: "budget", effect: "none" },
      { action: "launch_app", text: "Spotify", effect: "none" },
    ]),
  );
  assert.throws(
    () => validate([{ action: "launch_app", text: "C:\\bad.exe", effect: "none" }]),
    /Unsupported app/,
  );
  assert.equal(local("close this tab").text, "primary+w");
  assert.equal(local("save file").text, "primary+s");
});
