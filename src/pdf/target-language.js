// Text that is already in the target language is left as it is. Only Japanese
// is detected: kana and kanji are told from other scripts by their code
// points, so no language model is needed.
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}ー]/gu;
const HAN = /\p{Script=Han}/gu;
const LETTER = /\p{L}/gu;
const SKIP = "target-language";

// A block counts as Japanese from this share of its letters. Japanese text on
// slides is full of Latin terms, while an English paragraph that quotes a
// Japanese word stays well below it.
const BLOCK_SHARE = 0.1;
// The whole page is kept once Japanese blocks hold this share of its letters,
// so that the Latin headings and terms of a Japanese slide stay as written.
const PAGE_SHARE = 0.5;

const count = (text, pattern) => text.match(pattern)?.length ?? 0;

function isJapanese(text, sourceLanguage) {
  const kana = count(text, KANA);
  // Kanji alone can be Chinese, so a Chinese source needs kana as well.
  if (!kana && sourceLanguage === "zh") return false;
  const japanese = kana + count(text, HAN);
  return japanese > 0 && japanese >= count(text, LETTER) * BLOCK_SHARE;
}

// Takes the blocks written in the target language out of the translation
// targets. Returns true when the whole page is kept as it is.
export function keepTargetLanguage(blocks, { sourceLanguage, targetLanguage }) {
  // The language pair can change while the PDF is open: undo the last pass.
  for (const block of blocks)
    if (block.translationSkip === SKIP) {
      block.translate = true;
      delete block.translationSkip;
    }
  if (targetLanguage !== "ja" || sourceLanguage === "ja") return false;
  let letters = 0,
    japaneseLetters = 0;
  const japanese = new Set();
  // Blocks that are not targets still show which language the page is in.
  for (const block of blocks) {
    const text = block.text ?? "",
      size = count(text, LETTER);
    letters += size;
    if (!isJapanese(text, sourceLanguage)) continue;
    japaneseLetters += size;
    japanese.add(block);
  }
  const page = letters > 0 && japaneseLetters >= letters * PAGE_SHARE;
  for (const block of blocks)
    if (block.translate && (page || japanese.has(block))) {
      block.translate = false;
      block.translationSkip = SKIP;
    }
  return page;
}
