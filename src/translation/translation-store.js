// Gemini translations kept across tabs and browser restarts, in this
// extension's own IndexedDB. One record per document and setting
// (model, source and target language) maps source text to its translation.
// Nothing here leaves the browser.

const MAX_DOCUMENTS = 100;

// The SHA-256 of the PDF bytes, so the same file opened from another address
// (or saved locally) finds its translations.
export async function documentKey(bytes, crypto = globalThis.crypto) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// backend: { get(id), byDoc(doc), put(record), all(), delete(id), clear() }
export function createTranslationStore(
  backend = indexedDbBackend(),
  { maxDocuments = MAX_DOCUMENTS, now = Date.now } = {}
) {
  const recordId = (doc, setting) => `${doc}\n${setting}`;
  // Serialize writes so that merges never lose each other's entries.
  let writing = Promise.resolve();
  const queue = (task) => {
    const next = writing.then(task, task);
    writing = next.catch(() => {});
    return next;
  };

  async function prune() {
    const records = await backend.all();
    const documents = new Map();
    for (const r of records)
      documents.set(r.doc, Math.max(documents.get(r.doc) ?? 0, r.updated));
    if (documents.size <= maxDocuments) return;
    const keep = new Set(
      [...documents]
        .sort((a, b) => b[1] - a[1])
        .slice(0, maxDocuments)
        .map(([doc]) => doc)
    );
    for (const r of records) if (!keep.has(r.doc)) await backend.delete(r.id);
  }

  return {
    // Map(setting -> { texts: Map(source -> translation), complete })
    async load(doc) {
      const out = new Map();
      for (const r of await backend.byDoc(doc))
        out.set(r.setting, {
          texts: new Map(Object.entries(r.texts)),
          complete: r.complete,
        });
      return out;
    },
    // entries: [[source, translation]]. complete marks a finished document.
    save(doc, setting, entries, { complete = false } = {}) {
      return queue(async () => {
        const id = recordId(doc, setting);
        const old = await backend.get(id);
        const texts = { ...old?.texts };
        for (const [source, text] of entries)
          if (typeof source === "string" && typeof text === "string")
            texts[source] = text;
        await backend.put({
          id,
          doc,
          setting,
          texts,
          complete: complete || !!old?.complete,
          updated: now(),
        });
        if (!old) await prune(); // Only a new record can add a document.
      });
    },
    async count() {
      return new Set((await backend.all()).map((r) => r.doc)).size;
    },
    clear() {
      return queue(() => backend.clear());
    },
  };
}

function indexedDbBackend(indexedDB = globalThis.indexedDB) {
  const STORE = "translations";
  let opened;
  const open = () =>
    (opened ??= new Promise((resolve, reject) => {
      const request = indexedDB.open("pdf-translations", 1);
      request.onupgradeneeded = () =>
        request.result
          .createObjectStore(STORE, { keyPath: "id" })
          .createIndex("doc", "doc");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));
  const run = async (mode, action) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  };
  return {
    get: (id) => run("readonly", (s) => s.get(id)),
    byDoc: (doc) => run("readonly", (s) => s.index("doc").getAll(doc)),
    all: () => run("readonly", (s) => s.getAll()),
    put: (record) => run("readwrite", (s) => s.put(record)),
    delete: (id) => run("readwrite", (s) => s.delete(id)),
    clear: () => run("readwrite", (s) => s.clear()),
  };
}
