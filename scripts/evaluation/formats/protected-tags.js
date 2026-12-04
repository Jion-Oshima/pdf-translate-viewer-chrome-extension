// Tags that stand for protected source spans in the rejected protected and
// node formats: <r_hex/> for a reference, <m_hex/> for a formula.
export const protectedTagPattern = () => /<([rm]_[a-f0-9]+)\/>/g;

export function protectedRuns(text, mathSpans = []) {
  const spans = new Map(mathSpans.map((span) => [span.id, span]));
  const runs = [];
  let offset = 0;
  for (const match of text.matchAll(protectedTagPattern())) {
    if (match.index > offset)
      runs.push({ text: text.slice(offset, match.index) });
    const span = spans.get(match[1]);
    if (!span) throw new Error("保護した数式が見つかりません");
    runs.push({ math: span });
    offset = match.index + match[0].length;
  }
  if (offset < text.length) runs.push({ text: text.slice(offset) });
  return runs;
}
