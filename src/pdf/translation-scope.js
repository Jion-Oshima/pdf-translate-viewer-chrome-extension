// Document-level exclusions shared by local and Gemini translation. Text stays
// available for reading, selection and Gemini reference context.
export const isReferenceHeading = (text) =>
  /^(?:(?:\d+(?:\.\d+)*|[A-Z])[.)]?\s+)?(?:references|bibliography|参考文献|引用文献)\s*[:：]?\s*$/i.test(
    text.trim()
  );
const startsSection = (block) => {
  if (!["heading", "title"].includes(block.kind)) return false;
  const text = block.text.trim();
  if (
    /^(?:appendi(?:x|ces)\b|supplement(?:ary|al)?(?:\s+material)?\b)/i.test(
      text
    )
  )
    return true;
  const prefix = text.match(/^(?:[A-Z](?:\.\d+)*[.]?|\d+(?:\.\d+)*[.)]?)\s+/);
  if (!prefix) return false;
  // Bold bibliography entries can start with an author's initial too. A
  // multi-sentence author/title entry is not a new appendix section.
  const rest = text
    .slice(prefix[0].length)
    .replace(/\b[A-Z](?:\.\d+)+[.]?/g, "");
  return !/(?:\b[A-Z]\.\s+[A-Z]|\.\s+[A-Z])/.test(rest);
};

export function excludeReferences(blocks, continued = false) {
  let active = continued;
  for (const block of blocks) {
    if (
      ["heading", "title"].includes(block.kind) &&
      !block.translationSkip &&
      isReferenceHeading(block.text)
    )
      active = true;
    else if (active && !block.translationSkip && startsSection(block))
      active = false;
    if (active) {
      block.translate = false;
      block.translationSkip = "references";
    }
  }
  return active;
}

const HEADING_WORDS = ["references", "bibliography", "参考文献", "引用文献"];
const squash = (text) =>
  text.normalize("NFKC").replace(/\s+/g, "").toLowerCase();

// False only when no block of the page can be a reference heading. Block text
// is built from these strings with spaces added, so a heading's word shows up
// in their concatenation. Pieces of a heading's word in another order are also
// treated as a possible heading.
export function mayHaveReferenceHeading(strings) {
  const all = squash(strings.join(""));
  if (HEADING_WORDS.some((word) => all.includes(word))) return true;
  return strings.some((text) => {
    const piece = squash(text);
    return piece.length >= 3 && HEADING_WORDS.some((w) => w.includes(piece));
  });
}

// Whether the references section is still open after this page. A page that
// starts outside the references and has no reference heading ends outside
// them as well, so its layout is not analysed: only its text strings are read.
function referencesOpenAfter(row, rows, extract, pageText) {
  if (row.blocks) return Promise.resolve(row.referencesOpen);
  row.referencesP ??= (async () => {
    const index = rows.indexOf(row),
      previous = index > 0 ? rows[index - 1] : null;
    const before = previous
      ? await referencesOpenAfter(previous, rows, extract, pageText)
      : false;
    if (!before && pageText && !mayHaveReferenceHeading(await pageText(row)))
      return false;
    await loadTranslationBlocks(row, rows, extract, pageText);
    return row.referencesOpen;
  })().catch((error) => {
    row.referencesP = null;
    throw error;
  });
  return row.referencesP;
}

// pageText(row) -> the page's text strings. Without it, every preceding page
// is fully extracted.
export function loadTranslationBlocks(row, rows, extract, pageText) {
  if (row.blocks) return Promise.resolve(row.blocks);
  if (row.blocksP) return row.blocksP;
  // A jump to a bibliography continuation still needs the preceding section
  // state. This reads text only; it does not render or translate those pages.
  row.blocksP = (async () => {
    const index = rows.indexOf(row),
      previous = index > 0 ? rows[index - 1] : null;
    const [before, blocks] = await Promise.all([
      previous ? referencesOpenAfter(previous, rows, extract, pageText) : false,
      extract(row),
    ]);
    row.referencesOpen = excludeReferences(blocks, before);
    row.blocks = blocks;
    return blocks;
  })().catch((error) => {
    row.blocksP = null;
    throw error;
  });
  return row.blocksP;
}
