import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PDFDocument, StandardFonts } from "../src/lib/pdf-lib.esm.min.js";
import * as pdfjs from "../src/lib/pdf.min.mjs";

globalThis.self = globalThis;
const fontkit = await import("../src/lib/fontkit.umd.min.js");
globalThis.fontkit = fontkit.default ?? globalThis.fontkit;
const { exportPdf } = await import("../src/pdf/export.js");
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "../src/lib/pdf.worker.min.mjs",
  import.meta.url
).href;
test("a saved translation covers the block once and keeps the rest of the source page", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (path) =>
      new Response(await readFile(new URL("../src/" + path, import.meta.url)))
  );
  const doc = await PDFDocument.create(),
    page = doc.addPage([300, 300]);
  const font = await doc.embedFont(StandardFonts.TimesRoman);
  page.drawText("UNRELATED_SOURCE_SENTENCE", { x: 10, y: 250, size: 10, font });
  page.drawText("x", { x: 10, y: 200, size: 10, font });
  const block = {
    x0: 10,
    x1: 200,
    top: 90,
    bottom: 120,
    h: 10,
    colors: { bg: [255, 255, 255], fg: [0, 0, 0] },
    ja: "TEST $x_{1}$ AGAIN END",
  };
  // A translation equal to its source keeps the source page: nothing is drawn.
  const kept = {
    ...block,
    top: 140,
    bottom: 170,
    text: "KEPT_AS_WRITTEN",
    ja: "KEPT_AS_WRITTEN",
  };
  const viewport = { scale: 1, convertToPdfPoint: (x, y) => [x, 300 - y] };
  const result = await exportPdf("ja", await doc.save(), [
    { index: 1, vp: viewport, blocks: [block, kept] },
  ]);
  const pdf = await pdfjs.getDocument({
    data: result,
    disableFontFace: true,
    isEvalSupported: false,
  }).promise;
  try {
    const outputPage = await pdf.getPage(1),
      text = (await outputPage.getTextContent()).items
        .map((i) => i.str)
        .join(" ");
    assert.equal(text.match(/UNRELATED_SOURCE_SENTENCE/g)?.length, 1);
    assert.ok(text.includes("TEST"));
    assert.ok(text.includes("AGAIN"));
    assert.ok(!text.includes("_{"));
    assert.ok(!text.includes("KEPT_AS_WRITTEN"));
  } finally {
    await pdf.destroy();
  }
});
