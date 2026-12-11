// Text that is already in the target language is left as it is. Only Japanese
// is detected: kana and kanji are told from other scripts by their code
// points, so no language model is needed.
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}ー]/gu;
const HAN = /\p{Script=Han}/gu;
const LETTER = /\p{L}/gu;
const SKIP = "target-language";

// A page is kept whole once its Japanese blocks hold PAGE_SHARE of its letters,
// so that the Latin headings and terms of a Japanese slide stay as written.
// For that vote a block counts from VOTE_SHARE of its letters: Japanese text
// on slides is full of Latin terms.
const VOTE_SHARE = 0.1;
const PAGE_SHARE = 0.5;
// On a page that is not kept, a block is left alone only when it is mostly
// Japanese. An English caption that quotes a Japanese sentence is translated.
const BLOCK_SHARE = 0.5;

const count = (text, pattern) => text.match(pattern)?.length ?? 0;

// The share of a block's letters that are Japanese. Kanji alone can be
// Chinese: they count only beside kana, in the block itself when the source
// is Chinese, and otherwise anywhere on the page (an English paper that quotes
// Chinese examples has no kana at all).
function japaneseShare(text, kanaNearby) {
  const kana = count(text, KANA);
  if (!kana && !kanaNearby) return 0;
  const letters = count(text, LETTER);
  return letters ? (kana + count(text, HAN)) / letters : 0;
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
  const kanaOnPage =
    sourceLanguage !== "zh" &&
    blocks.some((block) => count(block.text ?? "", KANA) > 0);
  let letters = 0,
    japaneseLetters = 0;
  const share = new Map();
  // Blocks that are not targets still show which language the page is in.
  for (const block of blocks) {
    const text = block.text ?? "",
      size = count(text, LETTER);
    share.set(block, japaneseShare(text, kanaOnPage));
    letters += size;
    if (share.get(block) >= VOTE_SHARE) japaneseLetters += size;
  }
  const page = letters > 0 && japaneseLetters >= letters * PAGE_SHARE;
  for (const block of blocks)
    if (block.translate && (page || share.get(block) >= BLOCK_SHARE)) {
      block.translate = false;
      block.translationSkip = SKIP;
    }
  return page;
}
