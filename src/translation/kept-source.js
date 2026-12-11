// A translation that repeats its source (a paper title, a name or a term the
// translator chose to keep) is shown as the original page instead of being
// redrawn in the translation's font.
const squash = (text) => text.normalize("NFKC").replace(/\s+/g, " ").trim();

export const keepsSource = (block, text) =>
  typeof text === "string" && squash(text) === squash(block.text ?? "");
