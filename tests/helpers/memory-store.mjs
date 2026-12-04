// An in-memory stand-in for the IndexedDB backend of translation-store.js.
export function memoryBackend() {
  const records = new Map();
  const copy = (r) => structuredClone(r);
  return {
    get: async (id) => (records.has(id) ? copy(records.get(id)) : undefined),
    byDoc: async (doc) =>
      [...records.values()].filter((r) => r.doc === doc).map(copy),
    all: async () => [...records.values()].map(copy),
    put: async (record) => void records.set(record.id, copy(record)),
    delete: async (id) => void records.delete(id),
    clear: async () => records.clear(),
  };
}
