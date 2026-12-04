import test from "node:test";
import assert from "node:assert/strict";
import {
  excludeReferences,
  loadTranslationBlocks,
  mayHaveReferenceHeading,
} from "../src/pdf/translation-scope.js";
const block = (text, kind = "paragraph") => ({ text, kind, translate: true });

test("references span pages, while subsequent appendix headings resume translation", () => {
  const first = [
    block("Our conclusions."),
    block("References", "heading"),
    block("[1] A paper title.", "paragraph"),
  ];
  const second = [block("[2] The next paper."), block("[3] More references.")];
  const third = [
    block("[4] Last entry."),
    block("A. Implementation Details A.1. Pretraining", "heading"),
    block("We train our model."),
  ];
  const state = excludeReferences(first);
  assert.equal(state, true);
  assert.equal(first[0].translate, true);
  assert.equal(first[1].translate, false);
  assert.equal(excludeReferences(second, state), true);
  assert.ok(second.every((b) => b.translate === false));
  assert.equal(excludeReferences(third, true), false);
  assert.deepEqual(
    third.map((b) => b.translate),
    [false, true, true]
  );
  assert.equal(first[2].text, "[1] A paper title.");
});

test("mentions of references in ordinary prose do not start an exclusion", () => {
  const blocks = [
    block("References"),
    block("References are provided for reproducibility."),
    block("We refer to the bibliography."),
    block("10. Results", "heading"),
  ];
  assert.equal(excludeReferences(blocks), false);
  assert.ok(blocks.every((b) => b.translate));
  const multilingual = [
    block("参考文献", "heading"),
    block("研究のタイトル"),
    block("Supplementary Material", "heading"),
    block("More experiments."),
  ];
  assert.equal(excludeReferences(multilingual), false);
  assert.deepEqual(
    multilingual.map((b) => b.translate),
    [false, false, true, true]
  );
});

test("numbered references start a section, while author initials do not end it", () => {
  const blocks = [
    block("7.1 References", "heading"),
    block("A. Smith and B. Jones. A New Method.", "heading"),
    block("Another reference."),
    block("A Additional Experiments", "heading"),
    block("Appendix prose."),
  ];
  assert.equal(excludeReferences(blocks), false);
  assert.deepEqual(
    blocks.map((b) => b.translate),
    [false, false, false, true, true]
  );
  const label = [
    { ...block("References", "heading"), translationSkip: "figure" },
    block("Body text below a figure."),
  ];
  assert.equal(excludeReferences(label), false);
  assert.equal(label[1].translate, true);
  const continuation = [
    { ...block("A. Methods", "heading"), translationSkip: "figure" },
    block("[21] Bibliographic title."),
  ];
  assert.equal(excludeReferences(continuation, true), true);
  assert.ok(continuation.every((b) => b.translate === false));
});

test("jumping directly to a reference continuation shares extraction and applies previous-page state", async () => {
  const rows = [{ index: 1 }, { index: 2 }, { index: 3 }],
    calls = [];
  const extract = async (row) => {
    calls.push(row.index);
    return row.index === 1
      ? [block("References", "heading")]
      : row.index === 2
        ? [block("[12] An untranslated original title.")]
        : [block("B. More Experiments", "heading"), block("New results.")];
  };
  const [first, second] = await Promise.all([
    loadTranslationBlocks(rows[1], rows, extract),
    loadTranslationBlocks(rows[1], rows, extract),
  ]);
  assert.equal(first, second);
  assert.deepEqual(calls, [1, 2]);
  assert.equal(first[0].translate, false);
  assert.ok(
    (await loadTranslationBlocks(rows[2], rows, extract)).every(
      (b) => b.translate
    )
  );
});

test("an extraction failure can be retried without caching an incomplete reference state", async () => {
  const rows = [{}];
  let calls = 0;
  const extract = async () => {
    if (++calls === 1) throw new Error("temporary");
    return [block("References", "heading")];
  };
  await assert.rejects(
    loadTranslationBlocks(rows[0], rows, extract),
    /temporary/
  );
  assert.equal(rows[0].blocks, undefined);
  assert.equal(
    (await loadTranslationBlocks(rows[0], rows, extract))[0].translate,
    false
  );
});

test("pages before any reference heading are read as text, not laid out", async () => {
  const pages = [
    [block("Introduction", "heading"), block("We study models.")],
    [block("Method.")],
    [block("References", "heading"), block("[1] A. Author. Title.")],
    [block("[2] B. Author. Another title.")],
  ];
  const rows = pages.map((_, i) => ({ index: i + 1 })),
    extracted = [],
    texts = [];
  const extract = async (row) => {
    extracted.push(row.index);
    return pages[row.index - 1].map((b) => ({ ...b }));
  };
  const pageText = async (row) => {
    texts.push(row.index);
    return pages[row.index - 1].map((b) => b.text);
  };
  const last = await loadTranslationBlocks(rows[3], rows, extract, pageText);
  assert.equal(last[0].translate, false);
  assert.deepEqual(texts.sort(), [1, 2, 3]);
  assert.deepEqual(extracted.sort(), [3, 4]);
  assert.equal(rows[0].blocks, undefined);
  // A later request for a skipped page lays it out normally.
  const first = await loadTranslationBlocks(rows[0], rows, extract, pageText);
  assert.ok(first.every((b) => b.translate));
});

test("a reference heading split into pieces still counts as a possible heading", () => {
  assert.equal(mayHaveReferenceHeading(["We cite", "prior work."]), false);
  assert.equal(
    mayHaveReferenceHeading(["R", "E", "F", "E", "R", "E", "N", "C", "E", "S"]),
    true
  );
  assert.equal(mayHaveReferenceHeading(["ences", "Refer"]), true);
  assert.equal(mayHaveReferenceHeading(["参考", "文献"]), true);
  assert.equal(mayHaveReferenceHeading(["Ｂｉｂｌｉｏｇｒａｐｈｙ"]), true);
});

test("the text shortcut gives the same exclusions as laying out every page", async () => {
  const pool = [
    () => block("Results are good."),
    () => block("These references to prior work help."),
    () => block("References", "heading"),
    () => block("7 Bibliography", "heading"),
    () => block("A. Proofs", "heading"),
    () => block("Appendix", "heading"),
    () => block("[3] C. Author. A title. In Proc., 2020."),
    () => block("3.2 Ablations", "heading"),
    () => block("参考文献", "heading"),
  ];
  // mulberry32: a small deterministic generator with 32-bit integer steps
  let seed = 7;
  const random = (n) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
  let shortcuts = 0;
  for (let doc = 0; doc < 300; doc++) {
    const pages = Array.from({ length: 1 + random(8) }, () =>
      Array.from({ length: 1 + random(4) }, () => pool[random(pool.length)]())
    );
    const run = async (withText) => {
      const rows = pages.map((_, i) => ({ index: i + 1 }));
      const extract = async (row) =>
        pages[row.index - 1].map((b) => ({ ...b }));
      const pageText = withText
        ? async (row) => {
            shortcuts++;
            return pages[row.index - 1].map((b) => b.text);
          }
        : undefined;
      const target = random(rows.length);
      const out = [];
      for (const i of [target, ...rows.keys()])
        out[i] = (
          await loadTranslationBlocks(rows[i], rows, extract, pageText)
        ).map((b) => b.translate);
      return out;
    };
    const s0 = seed;
    const full = await run(false);
    seed = s0;
    assert.deepEqual(await run(true), full, `document ${doc}`);
  }
  assert.ok(shortcuts > 300, `text reads: ${shortcuts}`);
});

test("a text read failure can be retried", async () => {
  const rows = [{ index: 1 }, { index: 2 }];
  let fail = true;
  const extract = async () => [block("Text.")];
  const pageText = async () => {
    if (fail) throw new Error("temporary");
    return ["Text."];
  };
  await assert.rejects(
    loadTranslationBlocks(rows[1], rows, extract, pageText),
    /temporary/
  );
  fail = false;
  assert.ok(
    (await loadTranslationBlocks(rows[1], rows, extract, pageText))[0].translate
  );
});
