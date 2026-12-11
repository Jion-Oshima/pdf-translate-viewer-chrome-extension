import test from "node:test";
import assert from "node:assert/strict";
import { footnoteMarks } from "../src/pdf/footnote-marks.js";
import { toRuns } from "../src/pdf/math.js";

// Sizes and baselines as extracted from a paper set in 10pt: body glyphs are
// 9.96 high, a footnote mark is 6.97 high and sits 3.6 above the baseline.
function block(pieces) {
  let text = "";
  const parts = pieces.map(([str, options = {}]) => {
    if (text && !options.glued) text += " ";
    const start = text.length;
    text += str;
    return {
      str,
      start,
      end: text.length,
      h: options.small ? 6.97 : 9.96,
      base: options.raised ? 609.38 : options.lowered ? 615 : 613,
      lineBase: 613,
      fi: { math: !!options.math, mathRoman: !!options.mathRoman },
    };
  });
  return { text, h: 9.96, parts };
}
const mark = { small: true, raised: true };

test("a small raised number after a word or punctuation is a footnote mark", () => {
  assert.deepEqual(
    footnoteMarks(
      block([["extremely small gradients"], ["4", mark], [". To counteract"]])
    ),
    ["4"]
  );
  assert.deepEqual(
    footnoteMarks(block([["capacity of each GPU."], ["12", mark]])),
    ["12"]
  );
});

test("ordinary numbers, exponents, subscripts and a footnote's own number are not marks", () => {
  for (const pieces of [
    // The same size as the text.
    [["we use"], ["6"], ["layers"]],
    // An exponent in a formula font.
    [["scale by"], ["1", { ...mark, mathRoman: true }], ["d"]],
    [["the value x"], ["2", { ...mark, math: true }]],
    // An exponent after a number.
    [["about 10"], ["6", { ...mark, glued: true }], ["samples"]],
    // A subscript.
    [["the weights W"], ["1", { small: true, lowered: true }]],
    // The number that opens the footnote itself.
    [
      ["5", mark],
      ["We used values of 2.8", { glued: true }],
    ],
    // Three digits or letters.
    [["in the year"], ["2017", mark]],
    [["the note"], ["a", mark]],
  ])
    assert.deepEqual(footnoteMarks(block(pieces)), []);
});

test("the restored mark is drawn as a raised number", () => {
  assert.deepEqual(toRuns("推測している$^{4}$。"), [
    { t: "推測している", s: "" },
    { t: "4", s: "sup" },
    { t: "。", s: "" },
  ]);
});
