import test from "node:test";
import assert from "node:assert/strict";
import { createCitationDialog } from "../src/citations/citation-ui.js";

const deferred = () => {
  let resolve;
  const promise = new Promise((r) => {
    resolve = r;
  });
  return { promise, resolve };
};
function fixture(
  fileUrl = "https://doi.org/10.1234/paper",
  overrides = {},
  onPaperTitle = () => {},
  prepare = () => {}
) {
  const elements = new Map(),
    copied = [],
    downloads = [],
    calls = [];
  const $ = (id) => {
    if (!elements.has(id)) {
      elements.set(id, {
        hidden: true,
        open: false,
        style: {},
        value: "",
        textContent: "",
        disabled: false,
        classList: { toggle() {} },
        setAttribute() {},
        focus() {},
        addEventListener() {},
        getBoundingClientRect: () => ({ bottom: 60 }),
        showModal() {
          this.open = true;
        },
        close() {
          this.open = false;
          this.onclose?.();
        },
      });
      prepare(elements.get(id), id);
    }
    return elements.get(id);
  };
  const service = {
    resolve: async (id) => {
      calls.push(id);
      return {
        doi: "10.1234/paper",
        title: "Paper title",
        version: "DOI登録情報",
      };
    },
    formatted: async (_doi, style) => style + " citation",
    exported: async (_doi, format) =>
      format === "bibtex"
        ? "@article{key,\n  title={Paper}\n}"
        : format + " source",
    ...overrides,
  };
  const controller = createCitationDialog({
    document: { querySelector: $ },
    fileUrl,
    getPdf: () => ({}),
    service,
    onPaperTitle,
    clipboard: {
      writeText: async (text) => {
        copied.push(text);
      },
    },
    download: (text, filename) => {
      downloads.push({ text, filename });
    },
  });
  return { $, controller, copied, downloads, calls };
}

test("citation panel fetches only on opening and supports three copies and reference exports", async () => {
  const f = fixture();
  assert.equal(f.calls.length, 0);
  await f.controller.open();
  assert.equal(f.$("#citations").open, true);
  assert.equal(f.$("#citations").style.top, "68px");
  assert.equal(f.$("#citationContent").hidden, false);
  const scholar = new URL(f.$("#citationScholar").href);
  assert.equal(scholar.origin, "https://scholar.google.com");
  assert.equal(scholar.searchParams.get("q"), '"Paper title"');
  for (const style of ["mla", "apa", "iso"]) {
    assert.equal(f.$(`#citation-${style}`).textContent, style + " citation");
    await f.$(`#copy-${style}`).onclick();
  }
  assert.deepEqual(f.copied, ["mla citation", "apa citation", "iso citation"]);
  for (const id of ["bibtex", "endnote", "refman", "refworks"]) {
    await f.$(`#export-${id}`).onclick();
    await f.$("#citationExportCopy").onclick();
    f.$("#citationExportSave").onclick();
  }
  assert.deepEqual(
    f.downloads.map((d) => d.filename),
    ["citation.bib", "citation.ris", "citation.ris", "citation.ris"]
  );
  assert.equal(f.downloads[0].text, "@article{key,\n  title={Paper}\n}");
  assert.equal(f.copied[3], f.downloads[0].text);
});

test("unknown PDFs require an identifier, with validation before service calls", async () => {
  const f = fixture("file:///unknown.pdf");
  await f.controller.open();
  assert.equal(f.calls.length, 0);
  assert.equal(f.$("#citationLookup").hidden, false);
  const submit = () => f.$("#citationLookup").onsubmit({ preventDefault() {} });
  f.$("#citationIdentifier").value = "unknown";
  await submit();
  assert.equal(f.calls.length, 0);
  f.$("#citationIdentifier").value = "2301.08243";
  await submit();
  assert.deepEqual(f.calls, [{ type: "arxiv", value: "2301.08243" }]);
  assert.equal(f.$("#citationContent").hidden, false);
});

test("a typed paper title is looked up by title", async () => {
  const f = fixture("file:///unknown.pdf");
  await f.controller.open();
  f.$("#citationIdentifier").value = "Attention Is All You Need for Images";
  await f.$("#citationLookup").onsubmit({ preventDefault() {} });
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].type, "title");
  assert.equal(f.calls[0].value, "Attention Is All You Need for Images");
  assert.equal(f.$("#citationContent").hidden, false);
});

test("closing a panel prevents late metadata from revealing stale content", async () => {
  const pending = deferred();
  const f = fixture(undefined, { resolve: () => pending.promise });
  const opening = f.controller.open();
  await Promise.resolve();
  f.$("#citationClose").onclick();
  pending.resolve({ doi: "10.1234/paper", title: "late", version: "test" });
  await opening;
  assert.equal(f.$("#citationContent").hidden, true);
});

test("latest export selection wins when responses arrive out of order", async () => {
  const pending = deferred();
  const f = fixture(undefined, {
    exported: async (_doi, format) =>
      format === "bibtex" ? pending.promise : "RIS source",
  });
  await f.controller.open();
  const old = f.$("#export-bibtex").onclick();
  await f.$("#export-endnote").onclick();
  pending.resolve("late BibTeX");
  await old;
  assert.equal(f.$("#citationExportText").value, "RIS source");
  f.$("#citationExportSave").onclick();
  assert.deepEqual(f.downloads, [
    { text: "RIS source", filename: "citation.ris" },
  ]);
});

test("metadata and fast styles appear while a slow style is still pending; completed reopen reuses the panel", async () => {
  const pending = deferred(),
    formats = [];
  const f = fixture(undefined, {
    formatted: async (_doi, style) => {
      formats.push(style);
      return style === "iso" ? pending.promise : style + " early";
    },
  });
  const opening = f.controller.open();
  await new Promise(setImmediate);
  assert.equal(f.$("#citationContent").hidden, false);
  assert.equal(f.$("#citationPaperTitle").textContent, "Paper title");
  assert.equal(f.$("#citation-mla").textContent, "mla early");
  assert.equal(f.$("#copy-mla").disabled, false);
  assert.equal(f.$("#citation-iso").textContent, "取得中…");
  assert.equal(f.$("#copy-iso").disabled, true);
  await f.$("#copy-mla").onclick();
  pending.resolve("iso late");
  await opening;
  assert.equal(f.$("#citationStatus").textContent, "コピーしました");
  assert.equal(f.$("#citation-iso").textContent, "iso late");
  await f.$("#export-bibtex").onclick();
  f.$("#citationClose").onclick();
  await f.controller.open();
  assert.equal(f.calls.length, 1);
  assert.equal(formats.length, 3);
  assert.equal(f.$("#citationExport").hidden, false);
  assert.equal(f.$("#citation-iso").textContent, "iso late");
});

test("closing before metadata resolves does not start formatting requests", async () => {
  const pending = deferred();
  let started = 0;
  const f = fixture(undefined, {
    resolve: () => pending.promise,
    formatted: async () => {
      started++;
      return "unused";
    },
  });
  const opening = f.controller.open();
  await new Promise(setImmediate);
  f.$("#citationClose").onclick();
  pending.resolve({ doi: "10.1234/paper", title: "late", version: "test" });
  await opening;
  assert.equal(started, 0);
});

test("late formats from a previous identifier cannot overwrite a newly selected paper", async () => {
  const pending = deferred();
  const f = fixture(undefined, {
    resolve: async (id) => ({
      doi: id.value,
      title: id.value,
      version: "test",
    }),
    formatted: async (doi, style) =>
      doi === "10.1234/paper" ? pending.promise : style + " new",
  });
  const old = f.controller.open();
  await new Promise(setImmediate);
  f.$("#citationIdentifier").value = "10.1234/new";
  await f.$("#citationLookup").onsubmit({ preventDefault() {} });
  pending.resolve("stale");
  await old;
  assert.equal(f.$("#citationPaperTitle").textContent, "10.1234/new");
  assert.equal(f.$("#citation-mla").textContent, "mla new");
  await f.$("#copy-mla").onclick();
  assert.deepEqual(f.copied, ["mla new"]);
});

test("opening a PDF looks up only the record; the formats wait for the citation button", async () => {
  const formats = [];
  const f = fixture(undefined, {
    formatted: async (doi, style) => {
      formats.push(style);
      return style;
    },
  });
  await Promise.all([f.controller.prefetch(), f.controller.prefetch()]);
  assert.equal(f.calls.length, 1);
  assert.deepEqual(formats, []);
  await Promise.all([
    f.controller.prefetchFormats(),
    f.controller.prefetchFormats(),
  ]);
  assert.equal(f.calls.length, 1);
  assert.deepEqual(formats, ["mla", "apa", "iso"]);
  assert.equal(f.$("#citations").open, false);
  assert.equal(f.$("#citationContent").hidden, true);
});

test("pointer or focus on the citation button starts the format prefetch once", async () => {
  const listeners = [];
  const formats = [];
  const f = fixture(
    undefined,
    {
      formatted: async (doi, style) => {
        formats.push(style);
        return style;
      },
    },
    () => {},
    (element, id) => {
      if (id === "#cite")
        element.addEventListener = (event, listener, options) =>
          listeners.push({ event, listener, options });
    }
  );
  assert.deepEqual(
    listeners.map(({ event, options }) => [event, options.once]),
    [
      ["pointerenter", true],
      ["focus", true],
    ]
  );
  await listeners[0].listener();
  await listeners[1].listener();
  assert.deepEqual(formats, ["mla", "apa", "iso"]);
  assert.equal(f.calls.length, 1);
});

test("format prefetch for a local or unidentified PDF sends nothing", async () => {
  const f = fixture("file:///paper.pdf", {
    formatted: async () => assert.fail("no format lookup"),
  });
  await f.controller.prefetchFormats();
  assert.equal(f.calls.length, 0);
});

test("prefetch does not inspect local or unidentified PDF metadata or send it externally", async () => {
  for (const url of ["file:///paper.pdf", "https://example.com/private.pdf"]) {
    const f = fixture(url);
    await f.controller.prefetch();
    assert.equal(f.calls.length, 0);
  }
});

test("only original-URL prefetch supplies a tab title; manually selected citations never rename the PDF", async () => {
  const titles = [];
  const f = fixture(undefined, {}, (title) => titles.push(title));
  await f.controller.prefetch();
  assert.deepEqual(titles, ["Paper title"]);
  await f.controller.open();
  f.$("#citationIdentifier").value = "10.1234/other";
  await f.$("#citationLookup").onsubmit({ preventDefault() {} });
  assert.deepEqual(titles, ["Paper title"]);
});

test("local PDF titles are shown for confirmation before any lookup", async () => {
  const items = [
    {
      str: "Confidential Merger Plan for Example Corp",
      transform: [20, 0, 0, 20, 50, 700],
    },
    { str: "Jane Smith", transform: [10, 0, 0, 10, 50, 650] },
  ];
  const f = fixture("file:///memo.pdf");
  f.controller = undefined;
  const { createCitationDialog: create } =
    await import("../src/citations/citation-ui.js");
  const calls = [];
  const controller = create({
    document: { querySelector: f.$ },
    fileUrl: "file:///memo.pdf",
    getPdf: () => ({
      getMetadata: async () => ({}),
      getPage: async () => ({
        view: [0, 0, 612, 792],
        getTextContent: async () => ({ items }),
      }),
    }),
    service: {
      resolve: async (id) => {
        calls.push(id);
        return { doi: "10.1/x", title: "T", version: "v" };
      },
      formatted: async () => "",
      exported: async () => "",
    },
    download() {},
  });
  await controller.open();
  assert.equal(calls.length, 0);
  assert.equal(f.$("#citationLookup").hidden, false);
  assert.equal(
    f.$("#citationIdentifier").value,
    "Confidential Merger Plan for Example Corp"
  );
  await f.$("#citationLookup").onsubmit({ preventDefault() {} });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].type, "title");
  assert.match(calls[0].context, /Jane Smith/);
});

test("a venue citation links to its page and warns when the PDF title differs", async () => {
  const f = fixture("file:///unknown.pdf", {
    resolve: async (id) => {
      f.calls.push(id);
      return {
        title: "Attention is All you Need",
        version: "NeurIPS公式",
        sourceUrl: "https://proceedings.neurips.cc/x-Abstract.html",
        record: {},
      };
    },
  });
  await f.controller.open();
  f.$("#citationIdentifier").value =
    "https://proceedings.neurips.cc/paper_files/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Paper.pdf";
  await f.$("#citationLookup").onsubmit({ preventDefault() {} });
  assert.equal(f.calls[0].type, "venue");
  assert.equal(f.$("#citationSource").textContent, "取得元: NeurIPS公式");
  assert.equal(
    f.$("#citationSource").href,
    "https://proceedings.neurips.cc/x-Abstract.html"
  );
  // Without a DOI there is no separate DOI link.
  assert.equal(f.$("#citationDoi").hidden, true);
  // A typed identifier has no PDF title to compare against.
  assert.equal(f.$("#citationWarning").hidden, true);
});

test("opening a venue PDF whose own title differs shows the warning", async () => {
  const f = fixture();
  const controller = createCitationDialog({
    document: { querySelector: f.$ },
    fileUrl: "https://aclanthology.org/N19-1423.pdf",
    getPdf: () => ({
      getMetadata: async () => ({
        info: { Title: "A Completely Different Paper Title" },
      }),
      getPage: async () => ({
        view: [0, 0, 612, 792],
        getTextContent: async () => ({ items: [] }),
      }),
    }),
    service: {
      resolve: async () => ({
        title: "BERT: Pre-training of Deep Bidirectional Transformers",
        version: "ACL Anthology公式",
        doi: "10.18653/v1/N19-1423",
      }),
      formatted: async () => "",
      exported: async () => "",
    },
    download() {},
  });
  await controller.open();
  assert.equal(f.$("#citationWarning").hidden, false);
  assert.match(f.$("#citationWarning").textContent, /一致しません/);
});

test("an official citation with a DOI links its source and its DOI separately", async () => {
  const f = fixture("file:///unknown.pdf", {
    resolve: async () => ({
      title: "BERT",
      version: "ACL Anthology公式",
      sourceUrl: "https://aclanthology.org/N19-1423/",
      doi: "10.18653/v1/N19-1423",
      record: {},
    }),
  });
  await f.controller.open();
  f.$("#citationIdentifier").value = "https://aclanthology.org/N19-1423.pdf";
  await f.$("#citationLookup").onsubmit({ preventDefault() {} });
  assert.equal(f.$("#citationSource").textContent, "取得元: ACL Anthology公式");
  assert.equal(
    f.$("#citationSource").href,
    "https://aclanthology.org/N19-1423/"
  );
  assert.equal(f.$("#citationDoi").hidden, false);
  assert.equal(f.$("#citationDoi").textContent, "DOI: 10.18653/v1/N19-1423");
  assert.equal(
    f.$("#citationDoi").href,
    "https://doi.org/10.18653/v1/N19-1423"
  );
});
