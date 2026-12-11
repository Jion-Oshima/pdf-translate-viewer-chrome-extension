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

test("kanji without kana is Japanese unless the source is Chinese", () => {
  const title = () => [block("深層学習入門"), block("研究背景")];
  const japanese = title();
  assert.equal(keepTargetLanguage(japanese, pair), true);
  assert.deepEqual(targets(japanese), []);
  const chinese = title();
  assert.equal(
    keepTargetLanguage(chinese, { sourceLanguage: "zh", targetLanguage: "ja" }),
    false
  );
  assert.equal(targets(chinese).length, 2);
  // Kana shows Japanese even when the source is set to Chinese.
  const kana = [block("これは日本語のスライドです")];
  assert.equal(
    keepTargetLanguage(kana, { sourceLanguage: "zh", targetLanguage: "ja" }),
    true
  );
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
