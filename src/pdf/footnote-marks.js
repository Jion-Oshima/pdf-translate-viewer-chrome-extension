// Footnote marks in a block's source glyphs: one or two digits set small and
// raised after a word or punctuation. Text extraction flattens them into
// ordinary digits ("gradients 4."), which a translator can mistake for a
// citation and return as "[4]".
export function footnoteMarks(block) {
  const marks = [];
  for (const part of block.parts || []) {
    const text = part.str.trim();
    // Raised digits in a formula are exponents, not footnotes.
    if (!/^\d{1,2}$/.test(text) || part.fi?.math || part.fi?.mathRoman)
      continue;
    const lineBase = part.lineBase ?? part.base;
    if (part.h > block.h * 0.85 || lineBase - part.base < block.h * 0.15)
      continue;
    // The mark follows the text it belongs to. A digit after a digit is an
    // exponent, and the number that opens a footnote's own text is not a
    // reference to it.
    const before = block.text.slice(0, part.start).trimEnd().at(-1);
    if (!before || !/[\p{L}.,;:!?)\]"'”’]/u.test(before)) continue;
    marks.push(text);
  }
  return marks;
}
