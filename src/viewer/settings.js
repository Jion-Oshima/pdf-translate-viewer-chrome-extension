// 開いたときの自動翻訳とGemini APIの設定
import {
  createGeminiTranslator,
  DEFAULT_MODEL,
} from "../translation/gemini.js";
import { createPlamoTranslator } from "../translation/plamo.js";
import {
  DEFAULT_PLAMO_MODEL,
  modelInfo,
  modelStatus,
  prepareModel,
} from "../translation/browser-models.js";
import { dismissOnOutsideClick } from "./dialog.js";
import { showVersion } from "./app-version.js";

const DEFAULTS = {
  autoTranslate: true,
  geminiKey: "",
  geminiModel: DEFAULT_MODEL,
  plamoModel: DEFAULT_PLAMO_MODEL,
  // PLaMoはモデルのダウンロードが要るので、選んだ人だけが使う
  autoTranslateEngine: "chrome",
};

// 拡張機能の保存領域（この拡張だけが読める）に保存する。拡張の外で開いたとき（開発用）は localStorage
const area = self.chrome?.storage?.local;

// 廃止されたモデル → 代わりのモデル。Gemini 4 Argonは2026年12月15日に廃止され、
// それ以降はGemini 4 Carbonへ（Carbonの料金で）回されるため、勧められているNeonにする
const RETIRED_MODELS = { "gemini-4-argon": "gemini-4-neon" };

export async function loadSettings() {
  const settings = await readSettings();
  try {
    modelInfo(settings.plamoModel);
  } catch {
    settings.plamoModel = DEFAULT_PLAMO_MODEL;
  }
  const replacement = RETIRED_MODELS[settings.geminiModel];
  if (!replacement) return settings;
  const next = { ...settings, geminiModel: replacement };
  await saveSettings(next).catch(() => {});
  return next;
}

async function readSettings() {
  if (area) return { ...DEFAULTS, ...(await area.get(DEFAULTS)) };
  try {
    return {
      ...DEFAULTS,
      ...JSON.parse(localStorage.getItem("settings") || "{}"),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

async function saveSettings(s) {
  if (area) await area.set(s);
  else localStorage.setItem("settings", JSON.stringify(s));
}

const $ = (s) => document.querySelector(s);

// 設定ダイアログを開く。保存されたら新しい設定、キャンセルなら null を返す
// savedTranslations: 保存した翻訳の { count(), clear() }（使えない環境では null）
export function openSettings(current, { savedTranslations = null } = {}) {
  const dlg = $("#settings");
  dismissOnOutsideClick(dlg);
  const form = dlg.querySelector("form");
  const autoInput = $("#autoTranslate");
  const keyInput = $("#apiKey");
  const modelInput = $("#model");
  const modelPreset = $("#modelPreset");
  const testOut = $("#testResult");
  const testButton = $("#testKey");
  const plamoPreset = $("#plamoModelPreset"),
    plamoTest = $("#testPlamo"),
    plamoOut = $("#plamoTestResult"),
    autoEngine = $("#autoTranslateEngine"),
    downloadButton = $("#downloadPlamo"),
    modelFile = $("#plamoFile"),
    modelInfoOut = $("#plamoModelInfo");
  plamoPreset.value = current.plamoModel;
  autoEngine.value =
    current.autoTranslateEngine === "plamo" ? "plamo" : "chrome";
  let plamoJob = null,
    statusVersion = 0;
  async function refreshModelStatus() {
    const version = ++statusVersion;
    const info = modelInfo(plamoPreset.value);
    modelInfoOut.textContent = `${info.label}：${(info.bytes / 1e9).toFixed(2)} GB、保存状態を確認中…`;
    try {
      const status = await modelStatus(plamoPreset.value);
      if (version === statusVersion)
        modelInfoOut.textContent = `${info.label}：${(info.bytes / 1e9).toFixed(2)} GB、${status.ready ? "ダウンロード済み（次回から再利用）" : "未ダウンロード"}`;
    } catch (e) {
      if (version === statusVersion) modelInfoOut.textContent = e.message;
    }
  }
  function stopPlamoTest() {
    plamoJob?.abort();
    plamoJob = null;
    plamoTest.textContent = "ブラウザ内で翻訳テスト";
    downloadButton.textContent = "モデルをダウンロード";
    plamoPreset.disabled = modelFile.disabled = false;
  }
  const progress =
    (job) =>
    ({ loaded, total }) => {
      if (plamoJob === job)
        plamoOut.textContent = `モデルを保存中… ${(loaded / 1e6).toFixed(0)} / ${(total / 1e6).toFixed(0)} MB（${Math.floor((loaded / total) * 100)}%）`;
    };
  async function runPlamo(test, file) {
    if (plamoJob) {
      stopPlamoTest();
      plamoOut.textContent = "中断しました";
      return;
    }
    const job = new AbortController();
    plamoJob = job;
    const model = plamoPreset.value;
    plamoPreset.disabled = modelFile.disabled = true;
    plamoTest.textContent = downloadButton.textContent = "中断";
    plamoOut.textContent = "モデルを準備中…";
    try {
      await prepareModel(model, {
        signal: job.signal,
        onProgress: progress(job),
        file,
      });
      if (test) {
        const tr = createPlamoTranslator({
          model,
          signal: job.signal,
          onWait: (m) => {
            if (plamoJob === job) plamoOut.textContent = m;
          },
        });
        await tr.translateBatch(
          ["The meeting has been rescheduled to next Monday."],
          (_, text) => {
            if (plamoJob === job)
              plamoOut.textContent = `OK（ブラウザ内）：「${text}」`;
          }
        );
      } else if (plamoJob === job)
        plamoOut.textContent = "モデルの保存とSHA256検証が完了しました";
    } catch (e) {
      if (plamoJob === job) plamoOut.textContent = "NG：" + e.message;
    } finally {
      if (plamoJob === job) {
        stopPlamoTest();
        void refreshModelStatus();
      }
    }
  }
  plamoOut.textContent = "";
  modelFile.value = "";
  plamoPreset.onchange = () => {
    stopPlamoTest();
    plamoOut.textContent = "";
    void refreshModelStatus();
  };
  downloadButton.onclick = () => runPlamo(false);
  plamoTest.onclick = () => runPlamo(true);
  modelFile.onchange = () => {
    if (modelFile.files?.[0]) void runPlamo(false, modelFile.files[0]);
  };
  void refreshModelStatus();
  let testJob = null;
  function stopTest(message) {
    const job = testJob;
    testJob = null;
    if (job) {
      clearTimeout(job.timer);
      job.controller.abort();
    }
    testButton.textContent = "接続テスト";
    if (message !== undefined) testOut.textContent = message;
  }
  stopTest();
  showVersion($("#appVersion"));

  autoInput.checked = current.autoTranslate !== false;
  keyInput.value = current.geminiKey;
  keyInput.type = "password";
  modelInput.value = current.geminiModel;
  modelPreset.value = [...modelPreset.options].some(
    (option) => option.value === current.geminiModel
  )
    ? current.geminiModel
    : "custom";
  modelInput.hidden = modelPreset.value !== "custom";
  let customModel = modelInput.hidden ? "" : current.geminiModel;
  let previousPreset = modelPreset.value;
  modelPreset.onchange = () => {
    stopTest("");
    if (previousPreset === "custom") customModel = modelInput.value;
    modelInput.hidden = modelPreset.value !== "custom";
    modelInput.value = modelInput.hidden ? modelPreset.value : customModel;
    previousPreset = modelPreset.value;
  };
  testOut.textContent = "";
  showSavedTranslations(savedTranslations);

  $("#toggleKey").onclick = () => {
    keyInput.type = keyInput.type === "password" ? "text" : "password";
  };
  $("#clearKey").onclick = () => {
    stopTest("");
    keyInput.value = "";
  };
  keyInput.oninput = modelInput.oninput = () => stopTest("");
  $("#testKey").onclick = async () => {
    if (testJob) {
      stopTest("接続テストを中断しました");
      return;
    }
    if (!keyInput.value.trim()) {
      testOut.textContent = "APIキーを入力してください";
      return;
    }
    const job = { controller: new AbortController() };
    testJob = job;
    const model = modelInput.value.trim() || DEFAULT_MODEL;
    testButton.textContent = "テストを中断";
    testOut.textContent = `${model}：接続テスト中…`;
    job.timer = setTimeout(() => {
      if (testJob === job)
        stopTest(
          "NG：30秒以内に接続テストが完了しませんでした。モデル側の混雑・利用可否や通信状態を確認してください"
        );
    }, 30000);
    try {
      const tr = createGeminiTranslator({
        apiKey: keyInput.value.trim(),
        model,
        signal: job.controller.signal,
        sourceLanguage: "en",
        targetLanguage: "ja",
        onWait: (m) => {
          if (testJob === job) testOut.textContent = m;
        },
      });
      await tr.translateBatch(["Hello, world."], (_, t) => {
        if (testJob === job) testOut.textContent = `OK（${model}）：「${t}」`;
      });
    } catch (e) {
      if (testJob === job) testOut.textContent = "NG：" + e.message;
    } finally {
      if (testJob === job) stopTest();
    }
  };

  dlg.showModal();
  return new Promise((resolve) => {
    let saving = false;
    dlg.oncancel = () => {
      stopTest();
      stopPlamoTest();
      resolve(null);
    }; // Esc
    dlg.onclose = () => {
      stopTest();
      stopPlamoTest();
      if (!saving) resolve(null);
    }; // 外側クリックもキャンセル扱い
    // close イベントは描画のタイミングまで遅れることがあるので、ボタンの submit で判定する
    form.onsubmit = async (e) => {
      stopTest();
      stopPlamoTest();
      if (e.submitter?.value !== "save") {
        resolve(null);
        return;
      }
      e.preventDefault();
      try {
        modelInfo(plamoPreset.value);
      } catch (e) {
        plamoOut.textContent = e.message;
        return;
      }
      saving = true;
      const next = {
        autoTranslate: autoInput.checked,
        geminiKey: keyInput.value.trim(),
        geminiModel: modelInput.value.trim() || DEFAULT_MODEL,
        plamoModel: plamoPreset.value,
        autoTranslateEngine: autoEngine.value,
      };
      try {
        await saveSettings(next);
        dlg.close("save");
        resolve(next);
      } catch (error) {
        saving = false;
        plamoOut.textContent = "設定を保存できませんでした：" + error.message;
      }
    };
  });
}

function showSavedTranslations(saved) {
  const button = $("#clearSavedTranslations"),
    info = $("#savedTranslationsInfo");
  if (!button || !info) return;
  button.disabled = !saved;
  info.textContent = saved ? "" : "この環境では保存できません";
  if (!saved) return;
  const refresh = () =>
    saved.count().then(
      (n) => {
        info.textContent = `${n}文書`;
        button.disabled = n === 0;
      },
      () => {
        info.textContent = "読み込めませんでした";
      }
    );
  refresh();
  button.onclick = async () => {
    button.disabled = true;
    try {
      await saved.clear();
      info.textContent = "削除しました";
    } catch {
      info.textContent = "削除できませんでした";
      button.disabled = false;
    }
  };
}
