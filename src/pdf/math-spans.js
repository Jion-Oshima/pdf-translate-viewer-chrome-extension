// Formula spans in a block's source glyphs. The extension keeps a paragraph
// whose prose and formula glyphs cannot be told apart (mathUncertain) out of
// cross-page continuations; the evaluation formats also use the spans.
const strongMath = (part) =>
  part.fi.math || /^[\p{Script=Greek}\p{Sm}]+$/u.test(part.str.trim());
const mathPart = (part) =>
  strongMath(part) ||
  (part.fi.mathRoman && /^[\s\d.,:;()[\]{}=+−*/|^ˆˇ˘˙˚˜¯<>-]+$/.test(part.str));

export function sourceMathSpans(block) {
  const groups = [];
  let group = [];
  const flush = () => {
    if (group.some(strongMath)) groups.push(group);
    group = [];
  };
  for (const part of block.parts || []) {
    if (!mathPart(part)) {
      flush();
      continue;
    }
    const before = group.at(-1);
    if (
      before &&
      (Math.abs(part.base - before.base) > block.h * 0.55 ||
        /\S/.test(block.text.slice(before.end, part.start)))
    )
      flush();
    group.push(part);
  }
  flush();
  const spans = groups.map((parts) => {
    const start = parts[0].start,
      end = parts.at(-1).end;
    const main = parts.reduce((a, b) => (b.h > a.h ? b : a));
    return {
      start,
      end,
      text: block.text.slice(start, end),
      x0: Math.min(...parts.map((p) => p.x0)) - 0.3,
      x1: Math.max(...parts.map((p) => p.x1)) + 0.3,
      top: Math.min(...parts.map((p) => p.top)) - 0.3,
      bottom: Math.max(...parts.map((p) => p.bottom)) + 0.3,
      base: main.lineBase ?? main.base,
      h: block.h,
    };
  });
  // A mixed prose/formula glyph run cannot safely be split using an estimated
  // character width. Keep such a paragraph in the original PDF instead.
  let uncertain = (block.parts || []).some(
    (part) =>
      /[\p{Script=Greek}\p{Sm}ˆˇ˘˙˚˜¯]/u.test(part.str) &&
      !spans.some((span) => span.start <= part.start && span.end >= part.end)
  );
  for (let i = 1; i < spans.length; i++) {
    const a = spans[i - 1],
      b = spans[i];
    if (
      Math.abs(a.base - b.base) > block.h * 0.55 &&
      !/\S/.test(block.text.slice(a.end, b.start))
    )
      uncertain = true;
  }
  return { spans, uncertain };
}
