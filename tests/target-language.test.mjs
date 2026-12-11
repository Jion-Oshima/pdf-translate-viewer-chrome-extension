import test from "node:test";
import assert from "node:assert/strict";
import { keepTargetLanguage } from "../src/pdf/target-language.js";

const block = (text, translate = true) => ({ text, translate });
const pair = { sourceLanguage: "en", targetLanguage: "ja" };
const targets = (blocks) =>
  blocks.filter((b) => b.translate).map((b) => b.text);

test("a Japanese slide is kept whole, including its Latin heading and terms", () => {
  const blocks = [
    block("Attention Is All You Need"),
    block("Self-Attention: 各トークンが他の全トークンを参照する", false),
    block("ResNet-50とEfficientNet-B0をImageNetで比較した結果を示す"),
    block("計算量は系列長の2乗に比例する", false),
  ];
  assert.equal(keepTargetLanguage(blocks, pair), true);
  assert.deepEqual(targets(blocks), []);
  assert.equal(blocks[0].translationSkip, "target-language");
  // A block that was not a target is left untouched.
  assert.equal(blocks[1].translationSkip, undefined);
});

test("an English page translates as before, and only its Japanese block is kept", () => {
  const blocks = [
    block(
      "We propose a new architecture based solely on attention mechanisms, dispensing with recurrence and convolutions entirely."
    ),
    block("The Japanese word ねこ means cat in this long example sentence."),
    block("これは日本語で書かれた例文です。"),
    block(
      "Experiments on two machine translation tasks show these models to be superior in quality."
    ),
  ];
  assert.equal(keepTargetLanguage(blocks, pair), false);
  assert.deepEqual(targets(blocks), [
    blocks[0].text,
    blocks[1].text,
    blocks[3].text,
  ]);
  assert.equal(blocks[2].translationSkip, "target-language");
});

test("kanji count as Japanese only beside kana", () => {
  // A heading in kanji on a page that has kana elsewhere is Japanese.
  const slide = [block("研究背景"), block("これまでの手法をまとめる", false)];
  assert.equal(keepTargetLanguage(slide, pair), true);
  assert.deepEqual(targets(slide), []);
  // An English paper that quotes Chinese has no kana: nothing is kept.
  const chinese = () => [
    block("We evaluate on the following Chinese sentences."),
    block("今天天气很好，我们去公园散步。"),
    block("这个模型在多个任务上取得了很好的效果。"),
  ];
  const quoted = chinese();
  assert.equal(keepTargetLanguage(quoted, pair), false);
  assert.equal(targets(quoted).length, 3);
  // With Chinese as the source, kana in another block does not make the
  // Chinese blocks Japanese; a block with kana of its own still is.
  const mixed = [...chinese(), block("これは日本語の例文です。")];
  assert.equal(
    keepTargetLanguage(mixed, { sourceLanguage: "zh", targetLanguage: "ja" }),
    false
  );
  assert.deepEqual(targets(mixed), targets(chinese()));
});

test("an English block that quotes Japanese is still translated", () => {
  const blocks = [
    block(
      "We propose a new architecture based solely on attention mechanisms, dispensing with recurrence and convolutions entirely."
    ),
    block("Figure 3: Example input 「今日は晴れです」 and output."),
    block("今日は晴れです。明日は雨が降るでしょう。"),
  ];
  assert.equal(keepTargetLanguage(blocks, pair), false);
  assert.deepEqual(targets(blocks), [blocks[0].text, blocks[1].text]);
});

test("changing the language pair restores the blocks that were kept", () => {
  const blocks = [
    block("これは日本語で書かれた段落です。"),
    { text: "参考文献", translate: false, translationSkip: "references" },
  ];
  keepTargetLanguage(blocks, pair);
  assert.equal(blocks[0].translate, false);
  assert.equal(
    keepTargetLanguage(blocks, { sourceLanguage: "ja", targetLanguage: "en" }),
    false
  );
  assert.equal(blocks[0].translate, true);
  assert.equal("translationSkip" in blocks[0], false);
  // Another reason to skip a block is never cleared.
  assert.equal(blocks[1].translationSkip, "references");
  assert.equal(blocks[1].translate, false);
});

test("only a Japanese target is detected", () => {
  const blocks = [block("이것은 한국어 문장입니다")];
  assert.equal(
    keepTargetLanguage(blocks, { sourceLanguage: "en", targetLanguage: "ko" }),
    false
  );
  assert.equal(blocks[0].translate, true);
});
