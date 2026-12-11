import { cachedModelFile, modelInfo } from "./browser-models.js";

// How the model runs: CPU threads and whether to use WebGPU.
export const defaultRuntimeOptions = () => ({
  threads: Math.min(4, navigator.hardwareConcurrency || 1),
  gpu: false,
});

let runtime = null,
  selected = null,
  queue = Promise.resolve();
function exclusive(task) {
  const job = queue.then(task, task);
  queue = job.catch(() => {});
  return job;
}

async function dispose() {
  const previous = runtime;
  runtime = selected = null;
  await previous?.exit().catch(() => {});
}

async function withAbort(promise, signal, cancel) {
  if (!signal) return promise;
  signal.throwIfAborted();
  let abort;
  const interrupted = new Promise((_, reject) => {
    abort = () => {
      cancel?.();
      reject(signal.reason || new DOMException("中断しました", "AbortError"));
    };
    signal.addEventListener("abort", abort, { once: true });
  });
  try {
    return await Promise.race([promise, interrupted]);
  } finally {
    signal.removeEventListener("abort", abort);
  }
}

export function releaseBrowserModel() {
  return exclusive(dispose);
}

export function browserCompletion({
  model,
  prompt,
  signal,
  onWait = () => {},
  options = defaultRuntimeOptions(),
}) {
  return exclusive(async () => {
    signal?.throwIfAborted();
    const info = modelInfo(model);
    const key = `${model}:${options.threads}:${options.gpu}`;
    if (selected !== key || !runtime) {
      await dispose();
      const file = await cachedModelFile(model);
      signal?.throwIfAborted();
      onWait(`${info.label}をブラウザ内に読み込み中…`);
      const { Wllama } = await import("../lib/wllama/index.js");
      if (!WebAssembly.Suspending)
        throw new Error(
          "この版はWebAssembly JSPI対応のChromeが必要です。Chromeを最新版に更新してください"
        );
      const loadLog = [];
      let collecting = true;
      const log = (...args) => {
        if (collecting) {
          loadLog.push(args.join(" "));
          if (loadLog.length > 15) loadLog.shift();
        }
      };
      const engine = new Wllama(
        { default: new URL("../lib/wllama/wllama.wasm", import.meta.url).href },
        {
          logger: { debug: log, log, info: log, warn: log, error: log },
        }
      );
      runtime = engine;
      try {
        await withAbort(
          engine.loadModel([file], {
            n_ctx: 8192,
            n_parallel: 1,
            n_batch: 256,
            n_ubatch: 128,
            n_threads: options.threads,
            n_gpu_layers: options.gpu ? 99999 : 0,
            cache_ram_mib: 0,
            cache_idle_slots: false,
            warmup: false,
            jinja: false,
          }),
          signal,
          () => {
            void dispose();
          }
        );
        signal?.throwIfAborted();
        selected = key;
        collecting = false;
        onWait(`${info.label}を読み込みました。翻訳を始めます…`);
      } catch (error) {
        await dispose();
        signal?.throwIfAborted();
        throw new Error(
          `モデルを読み込めませんでした。${error.message} ${loadLog.slice(-4).join(" / ")}`,
          { cause: error }
        );
      }
    }
    try {
      return await withAbort(
        runtime.createCompletion({
          prompt,
          temperature: 0,
          max_tokens: 2048,
          stream: false,
          stop: ["<|plamo:tag|>", "<|plamo:bos|>"],
          abortSignal: signal,
        }),
        signal,
        () => {
          void dispose();
        }
      );
    } catch (error) {
      await dispose();
      signal?.throwIfAborted();
      throw error;
    }
  });
}
