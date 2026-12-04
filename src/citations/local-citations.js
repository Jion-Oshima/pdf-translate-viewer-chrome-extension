// Official BibTeX from proceedings sites, and citations built from it without
// a DOI. Only public bibliographic pages are requested; the PDF is not sent.

const VENUES = {
  neurips: "NeurIPS公式",
  pmlr: "PMLR公式",
  cvf: "CVF公式",
  acl: "ACL Anthology公式",
  openreview: "OpenReview公式",
  jmlr: "JMLR公式",
};
export const venueLabel = (site) => VENUES[site];

// PDF URL -> where its official BibTeX is published.
export function venueIdentifier(value) {
  let url;
  try {
    url = new URL(String(value || "").trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const path = url.pathname;
  const venue = (site, sources, page) => ({
    type: "venue",
    site,
    value: sources[0],
    sources,
    page,
  });
  if (/(^|\.)(neurips|nips)\.cc$/.test(host)) {
    // .../file/<hash>-Paper-Conference.pdf -> .../file/<hash>-Bibtex-Conference.bib
    const m =
      /^(.*)\/(?:file|hash)\/([0-9a-f]{32})-(?:Paper|Abstract)((?:-[A-Za-z0-9_]+)*)(?:\.pdf|\.html)?$/.exec(
        path
      );
    if (m)
      return venue(
        "neurips",
        [`${url.origin}${m[1]}/file/${m[2]}-Bibtex${m[3]}.bib`],
        `${url.origin}${m[1]}/hash/${m[2]}-Abstract${m[3]}.html`
      );
  }
  if (host === "proceedings.mlr.press") {
    // /v139/radford21a/radford21a.pdf, and /v37/ioffe15.pdf in older volumes.
    const m = /^\/(v\d+)\/([^/]+?)(?:\/\2(?:-supp)?\.pdf|\.pdf|\.html)$/.exec(
      path
    );
    if (m && !/-supp\.pdf$/.test(path)) {
      const page = `${url.origin}/${m[1]}/${m[2]}.html`;
      return venue("pmlr", [page], page);
    }
  }
  if (host === "raw.githubusercontent.com") {
    // Newer PMLR volumes keep their PDFs on GitHub:
    // /mlresearch/v235/main/assets/abe24a/abe24a.pdf
    const m = /^\/mlresearch\/(v\d+)\/[^/]+\/assets\/([^/]+)\/\2\.pdf$/.exec(
      path
    );
    if (m) {
      const page = `https://proceedings.mlr.press/${m[1]}/${m[2]}.html`;
      return venue("pmlr", [page], page);
    }
  }
  if (host === "openaccess.thecvf.com") {
    if (/\/papers\/[^/]+_paper\.pdf$/.test(path)) {
      const page =
        url.origin + path.replace(/\/papers\/([^/]+)\.pdf$/, "/html/$1.html");
      return venue("cvf", [page], page);
    }
    if (/\/html\/[^/]+_paper\.html$/.test(path))
      return venue("cvf", [url.origin + path], url.origin + path);
  }
  if (host === "aclanthology.org") {
    // N19-1423 and 2022.naacl-main.1, optionally with a version (v2). Attachments
    // such as 2022.naacl-main.1.attachment.pdf are not the paper itself.
    const m =
      /^\/([A-Z]\d{2}-\d{4}|\d{4}\.[a-z0-9-]+\.\d+)(?:v\d+)?(?:\.pdf|\.bib|\/)?$/.exec(
        path
      );
    if (m)
      return venue(
        "acl",
        [`${url.origin}/${m[1]}.bib`],
        `${url.origin}/${m[1]}/`
      );
  }
  if (host === "jmlr.org") {
    // /papers/volume20/17-123/17-123.pdf or /papers/v20/17-123.html
    const m =
      /^\/papers\/(?:volume(\d+)\/([^/]+)\/\2\.pdf|v(\d+)\/([^/]+?)\.(?:html|bib))$/.exec(
        path
      );
    if (m) {
      const [volume, key] = m[1] ? [m[1], m[2]] : [m[3], m[4]];
      return venue(
        "jmlr",
        [`https://jmlr.org/papers/v${volume}/${key}.bib`],
        `https://jmlr.org/papers/v${volume}/${key}.html`
      );
    }
  }
  if (host === "openreview.net" && /^\/(pdf|forum)\/?$/.test(path)) {
    const id = url.searchParams.get("id");
    if (id && /^[A-Za-z0-9_-]{4,64}$/.test(id))
      return venue(
        "openreview",
        [
          `https://api2.openreview.net/notes?id=${id}`,
          `https://api.openreview.net/notes?id=${id}`,
        ],
        `https://openreview.net/forum?id=${id}`
      );
  }
  return null;
}

const ENTITIES = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: " ",
};
// HTML character references -> text. Unknown named references stay as they are.
export const decodeHtml = (text) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, key) => {
    if (key[0] !== "#") return ENTITIES[key.toLowerCase()] ?? all;
    const n =
      key[1].toLowerCase() === "x"
        ? parseInt(key.slice(2), 16)
        : Number(key.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });

// The response body of a venue source -> one BibTeX entry, or null.
export function extractVenueBibtex(site, body) {
  let text = String(body || "");
  if (site === "openreview") {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return null;
    }
    const bib = data?.notes?.[0]?.content?._bibtex;
    text = typeof bib === "string" ? bib : bib?.value || "";
  } else if (site === "pmlr") {
    const m = /<code[^>]*\bid="bibtex"[^>]*>([\s\S]*?)<\/code>/i.exec(text);
    text = m ? decodeHtml(m[1]) : "";
  } else if (site === "cvf") {
    const m =
      /<div[^>]*class="[^"]*\bbibref\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i.exec(
        text
      );
    text = m
      ? decodeHtml(m[1].replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, ""))
      : "";
  }
  text = text.trim();
  return /^@[a-z]+\s*[{(]/i.test(text) && splitBibtex(text) ? text : null;
}

// One BibTeX entry split at its top-level commas; null for anything else.
export function splitBibtex(value) {
  const text = String(value || "").trim();
  const head = /^(@[a-z]+\s*)([{(])/i.exec(text);
  if (!head || /^@(comment|string|preamble)\b/i.test(text)) return null;
  const open = head[2],
    close = open === "{" ? "}" : ")";
  const base = open === "{" ? 1 : 0;
  let depth = base,
    quoted = false,
    start = head[0].length,
    end = -1;
  const parts = [];
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\\") {
      i++;
      continue;
    }
    if (ch === '"' && depth === base) quoted = !quoted;
    if (!quoted && depth === base && ch === close) {
      parts.push(text.slice(start, i).trim());
      end = i;
      break;
    }
    if (!quoted && depth === base && ch === ",") {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
    if (ch === "{") depth++;
    if (ch === "}") depth--;
  }
  // 複数エントリや不完全なデータは、推測で書き換えない。
  if (end < 0 || quoted || text.slice(end + 1).trim() || parts.length < 2)
    return null;
  const [key, ...fields] = parts;
  return {
    head: head[1],
    type: head[1].slice(1).trim().toLowerCase(),
    open,
    close,
    key,
    fields: fields.filter(Boolean),
  };
}

const fieldName = (raw) =>
  /^([A-Za-z][\w:-]*)\s*=/.exec(raw)?.[1].toLowerCase();

// Lay out one field per line; `omit` drops fields such as a long abstract.
export function layoutBibtex(value, omit = []) {
  const entry = splitBibtex(value);
  if (!entry) return String(value || "").trim();
  const fields = entry.fields
    .filter((f) => !omit.includes(fieldName(f)))
    .map((f) => f.replace(/^([A-Za-z][\w:-]*)\s*=\s*/, "$1 = "));
  return `${entry.head}${entry.open}${entry.key},\n${fields
    .map((f) => `  ${f}`)
    .join(",\n")}\n${entry.close}`;
}

const MONTHS = {
  jan: "January",
  feb: "February",
  mar: "March",
  apr: "April",
  may: "May",
  jun: "June",
  jul: "July",
  aug: "August",
  sep: "September",
  oct: "October",
  nov: "November",
  dec: "December",
};
const ACCENTS = {
  "'": "́",
  "`": "̀",
  "^": "̂",
  '"': "̈",
  "~": "̃",
  "=": "̄",
  ".": "̇",
  u: "̆",
  v: "̌",
  H: "̋",
  c: "̧",
  k: "̨",
  r: "̊",
};
const LETTERS = {
  L: "Ł",
  l: "ł",
  o: "ø",
  O: "Ø",
  ss: "ß",
  ae: "æ",
  AE: "Æ",
  oe: "œ",
  OE: "Œ",
  aa: "å",
  AA: "Å",
  i: "i",
  j: "j",
};

const SYMBOLS = {
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  epsilon: "ε",
  varepsilon: "ε",
  zeta: "ζ",
  eta: "η",
  theta: "θ",
  iota: "ι",
  kappa: "κ",
  lambda: "λ",
  mu: "μ",
  nu: "ν",
  xi: "ξ",
  pi: "π",
  rho: "ρ",
  sigma: "σ",
  tau: "τ",
  upsilon: "υ",
  phi: "φ",
  varphi: "φ",
  chi: "χ",
  psi: "ψ",
  omega: "ω",
  Gamma: "Γ",
  Delta: "Δ",
  Theta: "Θ",
  Lambda: "Λ",
  Xi: "Ξ",
  Pi: "Π",
  Sigma: "Σ",
  Phi: "Φ",
  Psi: "Ψ",
  Omega: "Ω",
  ell: "ℓ",
  infty: "∞",
  times: "×",
  cdot: "·",
  pm: "±",
  leq: "≤",
  le: "≤",
  geq: "≥",
  ge: "≥",
  to: "→",
  rightarrow: "→",
  sim: "∼",
  approx: "≈",
  star: "⋆",
};

// LaTeX in a BibTeX value -> plain Unicode text for people to read.
export function latexText(value) {
  let s = String(value || "");
  // 数式の記号は文字にし、$と上付き・下付きの記号を外す（$\beta$-VAE -> β-VAE）。
  s = s.replace(/\\([A-Za-z]+)(?![A-Za-z])\s?/g, (all, name) =>
    SYMBOLS[name] ? SYMBOLS[name] : all
  );
  s = s.replace(/\$([^$]*)\$/g, (_, math) => math.replace(/[\^_]/g, ""));
  s = s.replace(
    /\\(L|l|o|O|ss|ae|AE|oe|OE|aa|AA|i|j)(?![A-Za-z])\s?/g,
    (_, k) => LETTERS[k]
  );
  for (let i = 0; i < 3; i++)
    s = s
      .replace(
        /\\(['`^"~=.])\s*\{?\s*([A-Za-z])\s*\}?/g,
        (_, a, ch) => ch + ACCENTS[a]
      )
      .replace(
        /\\([uvHckr])\s*\{\s*([A-Za-z])\s*\}|\\([uvHckr])\s+([A-Za-z])/g,
        (_, a, ch, a2, ch2) => (ch || ch2) + ACCENTS[a || a2]
      )
      .replace(/\\[a-zA-Z]+\s*\{([^{}]*)\}/g, "$1");
  return s
    .replace(/\\([&%$#_{}])/g, "$1")
    .replace(/\\[a-zA-Z]+\s*/g, "")
    .replace(/``|''/g, '"')
    .replace(/[{}]/g, "")
    .replace(/~/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .normalize("NFC");
}

// URLとDOIは文字をそのまま残す（~ を空白にしない）。エスケープと波括弧だけ戻す。
const rawText = (value) =>
  String(value || "")
    .replace(/\\([&%$#_~])/g, "$1")
    .replace(/[{}]/g, "")
    .trim();

function fieldValue(raw) {
  let v = raw.replace(/^[A-Za-z][\w:-]*\s*=\s*/, "").trim();
  if (
    (v.startsWith("{") && v.endsWith("}")) ||
    (v.startsWith('"') && v.endsWith('"'))
  )
    v = v.slice(1, -1);
  else if (/^[a-z]{3}$/i.test(v)) v = MONTHS[v.toLowerCase()] || v;
  return v;
}

// Split "A and B and {C and D}" at top-level " and ".
function splitAuthors(value) {
  const names = [];
  let depth = 0,
    start = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "{") depth++;
    else if (value[i] === "}") depth--;
    else if (
      !depth &&
      /^\s+and\s+/i.test(value.slice(i)) &&
      /\s/.test(value[i])
    ) {
      names.push(value.slice(start, i));
      i += /^\s+and\s+/i.exec(value.slice(i))[0].length - 1;
      start = i + 1;
    }
  }
  names.push(value.slice(start));
  return names.map((n) => n.trim()).filter(Boolean);
}

function parseName(raw) {
  const name = raw.trim();
  if (/^\{[^{}]*\}$/.test(name)) return { literal: latexText(name) };
  const text = latexText(name);
  if (name.includes(",")) {
    // "von Last, First" or "von Last, Jr, First"
    const [family, ...rest] = text.split(",").map((s) => s.trim());
    return rest.length > 1
      ? { family, given: rest.slice(1).join(" "), suffix: rest[0] }
      : { family, given: rest[0] || "" };
  }
  return splitPlainName(text);
}

const PARTICLES = new Set(
  "van von der den de del della di da du dos das le la ter ten bin al".split(
    " "
  )
);
// "Ludwig van Beethoven" -> family "van Beethoven", given "Ludwig"
function splitPlainName(text) {
  const parts = String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length < 2) return { family: parts[0] || "", given: "" };
  let start = parts.length - 1;
  while (start > 1 && PARTICLES.has(parts[start - 1].toLowerCase())) start--;
  return {
    family: parts.slice(start).join(" "),
    given: parts.slice(0, start).join(" "),
  };
}

// BibTeX -> the fields the citation styles need.
export function bibtexRecord(value) {
  const entry = splitBibtex(value);
  if (!entry) return null;
  const f = {};
  for (const raw of entry.fields) {
    const name = fieldName(raw);
    if (name) f[name] = fieldValue(raw);
  }
  const kind = ["inproceedings", "conference", "incollection"].includes(
    entry.type
  )
    ? "conference"
    : entry.type === "article"
      ? "article"
      : "other";
  const pages = latexText(f.pages || "").replace(/\s*-+\s*/g, "–");
  const names = splitAuthors(f.author || "");
  // "A and B and others" の others は人名ではなく「ほか」。
  const etAl = names.length > 0 && /^others$/i.test(names.at(-1));
  return {
    kind,
    authors: (etAl ? names.slice(0, -1) : names).map(parseName),
    etAl,
    title: latexText(f.title),
    container: latexText(f.booktitle || f.journal || f.howpublished || ""),
    year: latexText(f.year),
    month: latexText(f.month),
    volume: latexText(f.volume),
    number: latexText(f.number),
    pages,
    publisher: latexText(f.publisher),
    doi: rawText(f.doi).replace(/^https?:\/\/(dx\.)?doi\.org\//i, ""),
    url: rawText(f.url),
  };
}

const initials = (given) =>
  given
    .split(/\s+/)
    .filter(Boolean)
    .map((w) =>
      w
        .split("-")
        .map((p) => (p[0] ? p[0].toUpperCase() + "." : ""))
        .join("-")
    )
    .join(" ");
const fullName = (a) =>
  a.literal ||
  [a.given, a.family].filter(Boolean).join(" ") +
    (a.suffix ? `, ${a.suffix}` : "");
const invertedName = (a) =>
  a.literal || [a.family, a.given, a.suffix].filter(Boolean).join(", ");
const end = (s) => (/[.?!]$/.test(s) ? s : s + ".");
const link = (r) => (r.doi ? `https://doi.org/${r.doi}` : r.url);

function mla(r) {
  const a = r.authors;
  const names =
    a.length === 0
      ? ""
      : a.length === 1 && !r.etAl
        ? invertedName(a[0])
        : a.length === 2 && !r.etAl
          ? `${invertedName(a[0])}, and ${fullName(a[1])}`
          : `${invertedName(a[0])}, et al`;
  const title = /[.?!]$/.test(r.title) ? `“${r.title}”` : `“${r.title}.”`;
  const parts = [
    r.container,
    r.kind === "article" && r.volume ? `vol. ${r.volume}` : "",
    r.kind === "article" && r.number ? `no. ${r.number}` : "",
    r.year,
    r.pages ? `pp. ${r.pages}` : "",
  ].filter(Boolean);
  return [
    names && end(names),
    title,
    parts.length ? end(parts.join(", ")) : "",
    link(r) ? end(link(r)) : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function apa(r) {
  const apaName = (x) =>
    x.literal ||
    [x.family, initials(x.given), x.suffix].filter(Boolean).join(", ");
  const a = r.authors.map(apaName);
  const names =
    a.length === 0
      ? ""
      : a.length === 1
        ? a[0]
        : a.length <= 20
          ? `${a.slice(0, -1).join(", ")}, & ${a.at(-1)}`
          : `${a.slice(0, 19).join(", ")}, . . . ${a.at(-1)}`;
  const listed = r.etAl && names ? `${a.join(", ")}, et al.` : names;
  const head = `${listed ? listed + " " : ""}(${r.year || "n.d."}). ${end(r.title)}`;
  let body;
  if (r.kind === "article") {
    body = [
      r.container,
      [r.volume, r.number ? `(${r.number})` : ""].join(""),
      r.pages,
    ]
      .filter(Boolean)
      .join(", ");
    body = body ? end(body) : "";
  } else if (r.kind === "conference") {
    const inner = [
      r.volume ? `Vol. ${r.volume}` : "",
      r.pages ? `pp. ${r.pages}` : "",
    ]
      .filter(Boolean)
      .join(", ");
    body = r.container ? `In ${r.container}${inner ? ` (${inner})` : ""}.` : "";
    if (r.publisher) body += ` ${end(r.publisher)}`;
  } else body = r.container ? end(r.container) : "";
  return [head, body, link(r)].filter(Boolean).join(" ").trim();
}

function iso(r) {
  const isoName = (x) =>
    x.literal || [x.family.toUpperCase(), x.given].filter(Boolean).join(", ");
  const a = r.authors.map(isoName);
  const names = r.etAl
    ? `${a.join(", ")} et al.`.replace(/^ et al\.$/, "")
    : a.length > 1
      ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`
      : a[0] || "";
  const parts = [
    `${names}${names && r.year ? ", " : ""}${r.year}.`,
    end(r.title),
  ];
  if (r.kind === "article") {
    parts.push(end(r.container));
    const loc = [
      r.volume ? `Vol. ${r.volume}` : "",
      r.number ? `no. ${r.number}` : "",
      r.pages ? `p. ${r.pages}` : "",
    ]
      .filter(Boolean)
      .join(", ");
    if (loc) parts.push(end(loc));
  } else {
    if (r.container) parts.push(`In: ${end(r.container)}`);
    if (r.publisher) parts.push(end(r.publisher));
    if (r.pages) parts.push(`P. ${r.pages}.`);
  }
  if (r.doi) parts.push(`DOI ${r.doi}.`);
  else if (r.url) parts.push(`Available from: ${r.url}`);
  return parts.filter((p) => p && p !== ".").join(" ");
}

export function formatRecord(record, style) {
  const format = { mla, apa, iso }[style];
  if (!format) throw new Error("未対応の引用形式です");
  return format(record);
}

export function risFromRecord(r) {
  const lines = [
    ["TY", { conference: "CPAPER", article: "JOUR" }[r.kind] || "GEN"],
  ];
  for (const a of r.authors) lines.push(["AU", invertedName(a)]);
  lines.push(["TI", r.title]);
  if (r.container)
    lines.push([r.kind === "article" ? "JO" : "T2", r.container]);
  if (r.year) lines.push(["PY", r.year]);
  if (r.volume) lines.push(["VL", r.volume]);
  if (r.number) lines.push(["IS", r.number]);
  const [sp, ep] = r.pages.split("–");
  if (sp) lines.push(["SP", sp]);
  if (ep) lines.push(["EP", ep]);
  if (r.publisher) lines.push(["PB", r.publisher]);
  if (r.doi) lines.push(["DO", r.doi]);
  if (r.url) lines.push(["UR", r.url]);
  lines.push(["ER", ""]);
  return lines.map(([k, v]) => `${k}  - ${v}`.trimEnd()).join("\n");
}

const bibEscape = (s) =>
  String(s)
    .replace(/[{}]/g, "")
    .replace(/([&%$#_])/g, "\\$1");
const ascii = (s) =>
  String(s || "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

export function bibtexFromRecord(r) {
  const type =
    { conference: "inproceedings", article: "article" }[r.kind] || "misc";
  const first = r.authors[0];
  const word =
    r.title
      .split(/\s+/)
      .map(ascii)
      .find((w) => w.length > 3) || "paper";
  const key = `${ascii(first?.family || first?.literal) || "anon"}${r.year || ""}${word}`;
  const fields = [
    ["title", `{${bibEscape(r.title)}}`],
    [
      "author",
      r.authors
        .map((a) =>
          a.literal ? `{${bibEscape(a.literal)}}` : bibEscape(invertedName(a))
        )
        .concat(r.etAl ? ["others"] : [])
        .join(" and "),
    ],
    [
      { conference: "booktitle", article: "journal" }[r.kind] || "howpublished",
      bibEscape(r.container),
    ],
    ["year", r.year],
    ["volume", r.volume],
    ["number", r.number],
    ["pages", r.pages.replace("–", "--")],
    ["publisher", bibEscape(r.publisher)],
    ["doi", r.doi],
    ["url", r.url],
  ].filter(([, v]) => v);
  return `@${type}{${key},\n${fields.map(([k, v]) => `  ${k} = {${v.replace(/^\{(.*)\}$/, "{$1}")}}`).join(",\n")}\n}`;
}

// An OpenAlex work -> a record for citing a paper with no DOI.
// "Journal of Machine Learning Research 15 (2014)" on a first page, or
// "Journal of Machine Learning Research 15:283-287, 2014" in an arXiv journal reference.
export function jmlrVolume(text) {
  const m =
    /journal of machine learning research,?\s+(?:vol(?:ume)?\.?\s*)?(\d{1,3})\s*[:(,]/i.exec(
      String(text || "")
    ) ||
    // 字間を空けた見出しは「J o u r n a l   o f …」と1字ずつに分かれて読める。
    /journalofmachinelearningresearch,?(?:vol(?:ume)?\.?)?(\d{1,3})[:(,]/i.exec(
      String(text || "").replace(/\s+/g, "")
    );
  return m ? Number(m[1]) : null;
}

// A JMLR volume page lists each paper's title (<dt>) before its BibTeX link.
export function jmlrIndexEntries(html) {
  return [
    ...String(html || "").matchAll(
      /<dt>([\s\S]*?)<\/dt>[\s\S]*?href=['"]?\/papers\/v(\d+)\/([^'"\s>]+?)\.bib/g
    ),
  ].map((m) => ({
    title: decodeHtml(m[1].replace(/<[^>]*>/g, ""))
      .replace(/\s+/g, " ")
      .trim(),
    volume: m[2],
    key: m[3],
  }));
}

// CVPR, ICCV and WACV papers also have an IEEE Xplore version with its own
// DOI and page numbers. The DOI names the conference and year.
export function cvfConference(doi) {
  const m = /^10\.1109\/(cvpr|iccv|wacv)[a-z0-9]*\.(\d{4})\./i.exec(
    String(doi || "")
  );
  return m ? { conf: m[1].toUpperCase(), year: Number(m[2]) } : null;
}

// The CVF page of a paper, as CVF names it: first author's surname and the
// first ten words of the title, with punctuation other than "." and "-"
// dropped. A guess; the paper list is the fallback.
export function cvfPaperPage({ conf, year }, family, title) {
  const ascii = (s) =>
    String(s || "")
      .replace(/[łŁ]/g, (c) => (c === "ł" ? "l" : "L"))
      .normalize("NFKD")
      .replace(/\p{M}/gu, "");
  const word = (w) => w.replace(/[^A-Za-z0-9.-]/g, "");
  const name = ascii(family).trim().split(/\s+/).map(word).join("_");
  const words = ascii(title).trim().split(/\s+/).slice(0, 10).map(word);
  if (!name || !words.join("")) return null;
  const dir =
    year >= 2021
      ? `content/${conf}${year}`
      : `content_${conf === "CVPR" && year <= 2018 ? "cvpr" : conf}_${year}`;
  return `https://openaccess.thecvf.com/${dir}/html/${name}_${words.join("_")}_${conf}_${year}_paper.html`;
}

// A CVF paper list: each paper's title and its page.
export function cvfIndexEntries(html) {
  return [
    ...String(html || "").matchAll(
      /<dt class="ptitle">\s*(?:<br>)?\s*<a href="([^"]+_paper\.html)">([\s\S]*?)<\/a>/g
    ),
  ].map((m) => ({
    title: decodeHtml(m[2].replace(/<[^>]*>/g, ""))
      .replace(/\s+/g, " ")
      .trim(),
    page: new URL(m[1], "https://openaccess.thecvf.com/").href,
  }));
}

// Older CVF lists are split by day; the conference page links each day.
export function cvfIndexDays(html) {
  return [
    ...new Set(
      [
        ...String(html || "").matchAll(
          /href="\/?([A-Z]+\d{4})(?:\.py)?\?day=(\d{4}-\d{2}-\d{2})"/g
        ),
      ].map((m) => `https://openaccess.thecvf.com/${m[1]}?day=${m[2]}`)
    ),
  ];
}

// A NeurIPS proceedings year: each paper's title and its abstract page.
export function neuripsIndexEntries(html) {
  return [
    ...String(html || "").matchAll(
      /href="(\/paper_files\/paper\/\d{4}\/hash\/[0-9a-f]{32}-Abstract[^"]*\.html)"[^>]*>([\s\S]*?)<\/a>/g
    ),
  ].map((m) => ({
    title: decodeHtml(m[2].replace(/<[^>]*>/g, ""))
      .replace(/\s+/g, " ")
      .trim(),
    page: `https://proceedings.neurips.cc${m[1]}`,
  }));
}

// Where OpenAlex says a work is published, as official-BibTeX sources. Its
// locations merge the arXiv preprint with the proceedings or journal page.
export function venueFromLocations(work) {
  const found = [];
  for (const loc of [work?.primary_location, ...(work?.locations || [])])
    for (const url of [loc?.landing_page_url, loc?.pdf_url]) {
      const id = url && venueIdentifier(url);
      if (id && !found.some((f) => f.value === id.value)) found.push(id);
    }
  // papers.nips.cc is an older mirror of proceedings.neurips.cc.
  return (
    found.sort(
      (a, b) =>
        /papers\.nips\.cc/.test(a.value) - /papers\.nips\.cc/.test(b.value)
    )[0] || null
  );
}

// A journal or conference location rather than a repository copy.
function publishedLocation(work) {
  const all = [work.primary_location, ...(work.locations || [])].filter(
    Boolean
  );
  return (
    all.find((l) => ["journal", "conference"].includes(l.source?.type)) ||
    work.primary_location ||
    {}
  );
}

export function openAlexRecord(work) {
  const location = publishedLocation(work);
  const source = location.source || {};
  const kind =
    ["conference-paper", "proceedings-article"].includes(work.type) ||
    source.type === "conference"
      ? "conference"
      : source.type === "journal"
        ? "article"
        : "other";
  const b = work.biblio || {};
  const pages = [b.first_page, b.last_page !== b.first_page ? b.last_page : ""]
    .filter(Boolean)
    .join("–");
  return {
    kind,
    authors: (work.authorships || [])
      .map((x) => x.author?.display_name || x.raw_author_name || "")
      .filter(Boolean)
      .map(splitPlainName),
    title: String(work.display_name || work.title || "").trim(),
    container: String(source.display_name || "").trim(),
    year: work.publication_year ? String(work.publication_year) : "",
    etAl: false,
    month: "",
    volume: b.volume || "",
    number: b.issue || "",
    pages,
    publisher: "",
    doi: "",
    url: location.landing_page_url || work.id || "",
  };
}
