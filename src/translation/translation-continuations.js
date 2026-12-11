// Only explicit word breaks at consecutive page boundaries share citations.
// Floats may precede the continuation, but unrelated prose must never be skipped.
const body = (b) =>
  b.kind === "paragraph" && b.translate !== false && !b.translationSkip;
const float = (b) =>
  ["figure", "table"].includes(b.translationSkip) ||
  b.kind === "caption" ||
  (b.kind === "other" && /^\d+$/.test(b.text.trim()));

// Be conservative: even abbreviations/decimal points restrict the movable
// region. Sentence segmenters can miss stops before names such as iBOT.
// Everything outside the punctuation around the seam keeps its citations.
function seam(a, b) {
  const lastStop = [...a.text.matchAll(/[.!?]/g)].at(-1)?.index ?? -1;
  const firstStop = b.text.search(/[.!?]/);
  return {
    a,
    b,
    fixedA: a.text.slice(0, lastStop + 1),
    fixedB: firstStop < 0 ? "" : b.text.slice(firstStop + 1),
  };
}

export function pageContinuations(pages) {
  const pairs = [];
  for (let i = 0; i + 1 < pages.length; i++) {
    const before = pages[i],
      after = pages[i + 1];
    if (after.page !== before.page + 1) continue;
    if (before.endComplete === false || after.startComplete === false) continue;
    const aIndex = before.blocks.findLastIndex(body);
    const bIndex = after.blocks.findIndex(body);
    if (aIndex < 0 || bIndex < 0) continue;
    const a = before.blocks[aIndex],
      b = after.blocks[bIndex];
    if (
      a.mathUncertain ||
      b.mathUncertain ||
      !/[a-z]{2,}-$/.test(a.text.trim()) ||
      !/^[a-z]{2,}\b/.test(b.text.trim()) ||
      !before.blocks.slice(aIndex + 1).every(float) ||
      !after.blocks.slice(0, bIndex).every(float)
    )
      continue;
    pairs.push(seam(a, b));
  }
  return pairs;
}

// A detached piece of a formula (a root sign, a subscript) that the layout
// analysis left as a block of its own.
const fragment = (b) =>
  b.kind === "other" && b.translate === false && [...b.text.trim()].length <= 3;

const MIN_HALF_WORDS = 6;

// A paragraph can also be cut in two inside a page: a formula fragment or a
// float ends the block in the middle of a sentence. Japanese word order may
// then move that sentence's citation into the other half, so the two halves
// share the citations of the sentence at the seam.
export function blockContinuations(pages) {
  const pairs = [];
  for (const page of pages)
    for (let i = 0; i < page.blocks.length; i++) {
      const a = page.blocks[i];
      if (!body(a)) continue;
      let j = i + 1;
      while (
        j < page.blocks.length &&
        (fragment(page.blocks[j]) || float(page.blocks[j]))
      )
        j++;
      const b = page.blocks[j];
      if (!b || !body(b)) continue;
      // The first half stops on an ordinary word and the second goes on in
      // lower case up to the end of the sentence. Table labels and names such
      // as "iBOT [79]" stay independent: they carry no sentence stop, and a
      // complete paragraph ends with punctuation.
      if (
        !/[a-z]{2,},?$/.test(a.text.trim()) ||
        !/^[a-z]{2,}\b/.test(b.text.trim()) ||
        !/[.!?]/.test(b.text) ||
        // A figure label or an address before the text is not half a sentence.
        a.text.trim().split(/\s+/).length < MIN_HALF_WORDS
      )
        continue;
      pairs.push(seam(a, b));
    }
  return pairs;
}
