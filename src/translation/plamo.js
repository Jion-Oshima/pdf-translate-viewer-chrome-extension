// PLaMo runs entirely inside this browser; there is no inference HTTP endpoint.
import { MissingTranslationsError } from "./gemini.js";
import { browserCompletion } from "./browser-runtime.js";
import { DEFAULT_PLAMO_MODEL, modelInfo } from "./browser-models.js";
export { DEFAULT_PLAMO_MODEL } from "./browser-models.js";

const LANGUAGES = new Set([
  "en",
  "ja",
  "zh-hans",
  "ko",
  "fr",
  "de",
  "es",
  "ru",
]);
const language = (code) => (code === "zh" ? "zh-hans" : code);

export function plamoCacheKey(model, source, target) {
  return JSON.stringify([
    "plamo-browser-pfml3-v1",
    model,
    modelInfo(model).sha256,
    source,
    target,
  ]);
}

function safeText(text) {
  if (/<\|plamo:[^>]*\|>/.test(text))
    throw new Error("原文にPLaMoの予約トークンが含まれるため翻訳できません");
  return text;
}

export function buildPlamoPrompt(text, source, target, context = "") {
  source = language(source);
  target = language(target);
  if (!LANGUAGES.has(source) || !LANGUAGES.has(target))
    throw new Error("PLaMoで未対応の言語コードです");
  return (
    "<|plamo:tag|>dataset<|plamo:msg|>translation" +
    (context ? "<|plamo:tag|>context<|plamo:msg|>" + safeText(context) : "") +
    "<|plamo:tag|>input<|plamo:key|>lang<|plamo:val|>" +
    source +
    "<|plamo:msg|>" +
    safeText(text) +
    "<|plamo:tag|>output<|plamo:key|>lang<|plamo:val|>" +
    target +
    "<|plamo:msg|>"
  );
}

// Bound requests for a 16K context. Keep Unicode code points intact.
export function splitPlamoText(text, limit = 1200) {
  const chars = Array.from(text),
    out = [];
  for (let start = 0; start < chars.length;) {
    let end = Math.min(start + limit, chars.length);
    if (end < chars.length) {
      for (let i = end; i > start + limit / 2; i--)
        if (/[\s。！？]/u.test(chars[i - 1])) {
          end = i;
          break;
        }
    }
    out.push(chars.slice(start, end).join(""));
    start = end;
  }
  return out;
}

export function createPlamoTranslator({
  model = DEFAULT_PLAMO_MODEL,
  sourceLanguage = "en",
  targetLanguage = "ja",
  signal,
  onWait = () => {},
  complete = browserCompletion,
} = {}) {
  modelInfo(model);
  async function request(text, context) {
    signal?.throwIfAborted();
    const body = await complete({
      model,
      prompt: buildPlamoPrompt(text, sourceLanguage, targetLanguage, context),
      signal,
      onWait,
    });
    signal?.throwIfAborted();
    const choice = body.choices?.[0];
    if (choice?.finish_reason !== "stop")
      throw new Error(
        "PLaMoの出力上限に達しました。この段落を再翻訳してください"
      );
    const result = choice.text?.trim();
    if (!result || /<\|plamo:/.test(result))
      throw new Error("PLaMoから有効な訳文が返りませんでした");
    return result;
  }

  async function translateText(text, context = "") {
    const out = [];
    for (const part of splitPlamoText(text, 900))
      out.push(await request(part, context));
    return out.join("\n");
  }

  return {
    async translateBatch(texts, onEach = () => {}) {
      const out = [];
      for (let i = 0; i < texts.length; i++) {
        const text = await translateText(texts[i]);
        out.push(text);
        onEach(i, text);
      }
      return out;
    },
    async translateDocument(
      pages,
      ids,
      onTranslation = () => {},
      onBatch = () => {}
    ) {
      const blocks = pages.flatMap((p) => p.blocks);
      const positions = new Map(blocks.map((b, i) => [b.id, i]));
      const out = new Map();
      try {
        for (let index = 0; index < ids.length; index++) {
          signal?.throwIfAborted();
          const id = ids[index],
            position = positions.get(id),
            block = blocks[position];
          if (!block) throw new Error("翻訳対象の原文が見つかりません");
          onBatch({ index: index + 1, total: ids.length });
          // Keep formulas in the original PDF rather than risking altered notation.
          const context = Array.from(
            blocks
              .slice(Math.max(0, position - 1), position + 2)
              .filter((b) => b.id !== id)
              .map((b) => b.text)
              .join("\n")
          )
            .slice(0, 400)
            .join("");
          const text =
            block.mathUncertain || block.mathSpans?.length
              ? null
              : await translateText(block.text, context);
          signal?.throwIfAborted();
          out.set(id, text);
          onTranslation(id, text);
          onBatch({ translations: new Map([[id, text]]) });
        }
        return out;
      } catch (error) {
        signal?.throwIfAborted();
        throw new MissingTranslationsError(
          error.message,
          out,
          ids.filter((id) => !out.has(id))
        );
      }
    },
  };
}
