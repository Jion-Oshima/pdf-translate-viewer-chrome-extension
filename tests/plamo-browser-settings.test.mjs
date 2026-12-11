import test from "node:test";
import assert from "node:assert/strict";
import { modelInfo } from "../src/translation/browser-models.js";

const elements = new Map();
function element(selector) {
  if (!elements.has(selector))
    elements.set(selector, {
      value: "",
      hidden: false,
      checked: false,
      textContent: "",
      options: [],
      addEventListener() {},
      querySelector: element,
      showModal() {
        this.open = true;
      },
      close() {
        this.open = false;
        this.onclose?.();
      },
    });
  return elements.get(selector);
}
let saved = {};
globalThis.self = globalThis;
globalThis.chrome = {
  storage: {
    local: {
      async get(defaults) {
        return { ...defaults, ...saved };
      },
      async set(value) {
        saved = { ...saved, ...value };
      },
    },
  },
};
const dir = {
  async getDirectoryHandle() {
    return dir;
  },
  async getFileHandle(name) {
    const model = name.startsWith("plamo-3-translate-2b")
      ? "plamo-3-translate-2b"
      : "plamo-3-translate-0.8b";
    const info = modelInfo(model);
    return {
      async getFile() {
        return name.endsWith(".json")
          ? {
              async text() {
                return JSON.stringify({ sha256: info.sha256 });
              },
            }
          : { size: info.bytes };
      },
    };
  },
};
Object.defineProperty(globalThis, "navigator", {
  configurable: true,
  value: {
    storage: {
      async getDirectory() {
        return dir;
      },
    },
    locks: {
      async request(_key, _options, fn) {
        return fn();
      },
    },
  },
});
globalThis.document = { querySelector: element };
const { loadSettings, openSettings } =
  await import("../src/viewer/settings.js");
element("#modelPreset").options = [
  { value: "gemini-3.5-flash-lite" },
  { value: "custom" },
];
const submit = () =>
  element("form").onsubmit({
    submitter: { value: "save" },
    preventDefault() {},
  });

test("the built-in translator stays the default engine and PLaMo needs no endpoint", async () => {
  saved = {};
  const current = await loadSettings();
  assert.equal(current.plamoModel, "plamo-3-translate-0.8b");
  assert.equal(current.autoTranslateEngine, "chrome");
  assert.equal(current.plamoEndpoint, undefined);
});

test("selecting 2B persists without losing Gemini settings", async () => {
  saved = {
    geminiKey: "test-key",
    geminiModel: "gemini-3.5-flash-lite",
    plamoEndpoint: "http://localhost:8000",
  };
  const current = await loadSettings(),
    result = openSettings(current);
  element("#plamoModelPreset").value = "plamo-3-translate-2b";
  element("#plamoModelPreset").onchange();
  await submit();
  const next = await result;
  assert.equal(next.geminiKey, "test-key");
  assert.equal(next.geminiModel, current.geminiModel);
  assert.equal(next.plamoModel, "plamo-3-translate-2b");
  assert.equal(next.plamoEndpoint, undefined);
  assert.equal(element("#settings").open, false);
});

test("unsupported model cannot be saved", async () => {
  const before = { ...saved },
    result = openSettings(await loadSettings());
  element("#plamoModelPreset").value = "unknown";
  await submit();
  assert.deepEqual(saved, before);
  assert.equal(element("#settings").open, true);
  assert.match(element("#plamoTestResult").textContent, /0.8Bまたは2B/);
  element("#settings").close();
  assert.equal(await result, null);
});

test("cancel preserves Gemini and PLaMo settings", async () => {
  const before = { ...saved },
    result = openSettings(await loadSettings());
  element("#apiKey").value = "do-not-save";
  element("#settings").close();
  assert.equal(await result, null);
  assert.deepEqual(saved, before);
});

test("prepared model is reused without network download", async () => {
  const result = openSettings(await loadSettings()),
    originalFetch = globalThis.fetch;
  globalThis.fetch = () => assert.fail("cached model downloaded again");
  try {
    await element("#downloadPlamo").onclick();
    assert.match(element("#plamoTestResult").textContent, /完了/);
  } finally {
    globalThis.fetch = originalFetch;
    element("#settings").close();
  }
  assert.equal(await result, null);
});
