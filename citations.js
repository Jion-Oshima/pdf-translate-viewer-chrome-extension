// 公開された識別子と書誌情報だけを使う。PDF本文・APIキー・Cookieは送らない。
const ARXIV_ID = "(?:\\d{4}\\.\\d{4,5}|[a-z][a-z.-]+/\\d{7})(?:v\\d+)?";
const plain = (s) =>
  String(s || "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
const normalized = (s) =>
  plain(s)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
const baseArxiv = (s) => s.replace(/v\d+$/i, "");

export function citationIdentifier(value) {
  let text = String(value || "").trim();
  try {
    text = decodeURIComponent(text);
  } catch {
    /* そのまま判定する */
  }
  const arxiv = new RegExp(
    `(?:arxiv\\.org/(?:pdf|abs)/|arxiv:\\s*|^)(${ARXIV_ID})(?:\\.pdf)?(?:$|[\\s?#])`,
    "i"
  ).exec(text);
  if (arxiv) return { type: "arxiv", value: baseArxiv(arxiv[1]) };
  const doi = /10\.\d{4,9}\/[^\s<>"?#]+/i.exec(text);
  if (doi) {
    let id = doi[0].replace(/[.,;]+$/, "");
    while (
      id.endsWith(")") &&
      (id.match(/\)/g)?.length || 0) > (id.match(/\(/g)?.length || 0)
    )
      id = id.slice(0, -1);
    if (/\/doi\/(?:pdf|epdf)\//i.test(text)) id = id.replace(/\.pdf$/i, "");
    return { type: "doi", value: id };
  }
  return null;
}

// タイトル照合に使える長さか。短い語句は別の論文と一致しやすい。
const MIN_TITLE = 15;
const titleCandidate = (value) => {
  const title = plain(value);
  return normalized(title).length >= MIN_TITLE &&
    title.length <= 500 &&
    !/\.pdf$/i.test(title) &&
    /\s/.test(title)
    ? title
    : null;
};

// 1ページ目の上半分で、いちばん大きな横書きの文字の並びを題名とみなす。
// 回転した文字（arXivの欄外の表示など）と、小さな上付きの記号は除く。
export function firstPageTitle(items, pageHeight, pageBottom = 0) {
  const runs = [];
  let run = null;
  for (const item of items || []) {
    const t = item?.transform;
    if (!item?.str?.trim()) continue;
    const size =
      Array.isArray(t) && !t[1] && !t[2] && t[0] > 0 && t[3] > 0 ? t[3] : 0;
    const upper =
      !pageHeight || (Array.isArray(t) && t[5] > pageBottom + pageHeight / 2);
    if (size && upper && run && Math.abs(size - run.size) <= run.size * 0.05)
      run.parts.push(item.str);
    else {
      run = size && upper ? { size, parts: [item.str] } : null;
      if (run) runs.push(run);
    }
  }
  // 大きい順に試す。ロゴなどの短い語句は題名として使わない。
  for (const r of runs.sort((a, b) => b.size - a.size)) {
    const title = titleCandidate(
      r.parts.join(" ").replace(/-\s+(?=\p{Ll})/gu, "-")
    );
    if (title) return title;
  }
  return null;
}

export async function detectCitationIdentifier(fileUrl, pdf) {
  const fromUrl = citationIdentifier(fileUrl);
  if (fromUrl) return fromUrl;
  const titles = [];
  try {
    const { info = {}, metadata } = await pdf.getMetadata();
    for (const value of [
      info.DOI,
      info.Subject,
      info.Keywords,
      metadata?.get("prism:doi"),
      metadata?.get("dc:identifier"),
    ]) {
      for (const entry of Array.isArray(value) ? value : [value]) {
        const id = citationIdentifier(entry);
        if (id) return id;
      }
    }
    titles.push(metadata?.get("dc:title"), info.Title);
  } catch {
    /* 識別情報のないPDFもある */
  }
  try {
    const page = await pdf.getPage(1);
    const content = await page.getTextContent();
    const text = content.items.map((item) => item.str).join(" ");
    // 本文中の任意の数字をDOIとみなさず、明示された識別子だけを見る。
    const id =
      new RegExp(`arxiv:\\s*(${ARXIV_ID})`, "i").exec(text)?.[0] ||
      /(?:https?:\/\/(?:dx\.)?doi\.org\/|\bdoi:\s*)10\.\d{4,9}\/[^\s<>]+/i.exec(
        text
      )?.[0];
    if (id) return citationIdentifier(id);
    const height = page.view?.[3] - page.view?.[1];
    titles.push(
      firstPageTitle(
        content.items,
        height > 0 ? height : 0,
        height > 0 ? page.view[1] : 0
      )
    );
    // 識別子がなければ、題名で公開の書誌データベースを照合する。
    // 1ページ目の文字は著者の確認にだけ使い、外部へは送らない。
    return titleIdentifier(titles, text);
  } catch {
    return titleIdentifier(titles, "");
  }
}

function titleIdentifier(values, context) {
  const titles = [];
  for (const value of values) {
    const title = titleCandidate(value);
    if (title && !titles.some((t) => normalized(t) === normalized(title)))
      titles.push(title);
  }
  return titles.length
    ? { type: "title", value: titles[0], titles, context }
    : null;
}

// 手入力の値。DOI・arXiv IDでなければ、十分な長さの題名として扱う。
export function citationQuery(value) {
  return citationIdentifier(value) || titleIdentifier([value], "");
}

function decodeEntities(text) {
  const entities = {
    amp: "&",
    quot: '"',
    apos: "'",
    lt: "<",
    gt: ">",
    nbsp: " ",
  };
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,
    (original, key) => {
      if (key[0] !== "#") return entities[key.toLowerCase()] || original;
      const number =
        key[1].toLowerCase() === "x"
          ? parseInt(key.slice(2), 16)
          : Number(key.slice(1));
      return number > 0 && number <= 0x10ffff
        ? String.fromCodePoint(number)
        : original;
    }
  );
}

export function parseArxivMetadata(html) {
  const meta = new Map();
  for (const tag of html.match(/<meta\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi) ||
    []) {
    const attributes = Object.fromEntries(
      [...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)].map((m) => [
        m[1].toLowerCase(),
        decodeEntities(m[3]),
      ])
    );
    const key = attributes.name?.toLowerCase();
    if (key && attributes.content)
      meta.set(key, [...(meta.get(key) || []), attributes.content]);
  }
  return {
    title: meta.get("citation_title")?.[0] || "",
    authors: meta.get("citation_author") || [],
    doi: meta.get("citation_doi")?.[0],
    year: Number((meta.get("citation_date")?.[0] || "").slice(0, 4)),
  };
}

export function matchingPublication(items, arxiv) {
  const title = normalized(arxiv.title),
    authorName = plain(arxiv.authors[0]);
  const firstAuthor = normalized(authorName);
  if (title.length < 15 || !firstAuthor) return null;
  const matches = items.filter((item) => {
    const family = normalized(item.author?.[0]?.family);
    const year = item.published?.["date-parts"]?.[0]?.[0];
    return (
      ["journal-article", "proceedings-article"].includes(item.type) &&
      normalized(item.title?.[0]) === title &&
      family &&
      (authorName.includes(",")
        ? normalized(authorName.split(",")[0]) === family
        : firstAuthor.endsWith(family)) &&
      (!arxiv.year || !year || Math.abs(year - arxiv.year) <= 4) &&
      citationIdentifier(item.DOI)?.type === "doi"
    );
  });
  // 同名の別論文や複数の出版版を推測で選ばない。
  return matches.length === 1 ? matches[0] : null;
}

// 名前の照合用に、文字だけの単語の列にする（数字の上付きや記号は区切りとして扱う）。
const words = (s) =>
  decodeEntities(plain(s))
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .match(/\p{L}+/gu) || [];
const containsWords = (haystack, needle) =>
  needle.length > 0 &&
  haystack.some((_, i) => needle.every((w, j) => haystack[i + j] === w));

// 題名の完全一致（大文字・記号・空白は無視）と、分かる場合は先頭著者の姓を確かめる。
function titleMatches(records, title, context) {
  const want = normalized(title),
    page = context ? words(context) : null;
  return records.filter(
    (record) =>
      normalized(decodeEntities(plain(record.title))) === want &&
      (!page || containsWords(page, words(record.family)))
  );
}
// 候補が1件に絞れないときは推測で選ばない。
function uniqueTitleMatch(records, title, context) {
  const matches = titleMatches(records, title, context);
  return matches.length === 1 ? matches[0] : null;
}

const PUBLISHED_TYPES = [
  "journal-article",
  "proceedings-article",
  "book-chapter",
  "book",
  "monograph",
  "report",
];
const PREPRINT_TYPES = ["posted-content"];
export function matchingCrossrefTitle(items, title, context = "") {
  const records = items
    .filter((item) => citationIdentifier(item.DOI)?.type === "doi")
    .map((item) => ({
      doi: citationIdentifier(item.DOI).value,
      type: item.type,
      title: item.title?.[0],
      family: item.author?.[0]?.family,
    }));
  // 出版版を優先する。出版版が複数あれば曖昧なので、プレプリントにも落とさない。
  // 査読コメントやデータセットなど、論文そのものでない登録は使わない。
  const published = titleMatches(
    records.filter((r) => PUBLISHED_TYPES.includes(r.type)),
    title,
    context
  );
  if (published.length)
    return published.length === 1 ? published[0].doi : undefined;
  return uniqueTitleMatch(
    records.filter((r) => PREPRINT_TYPES.includes(r.type)),
    title,
    context
  )?.doi;
}

export function matchingArxivTitle(items, title, context = "") {
  const records = items.flatMap((item) => {
    const id = /^10\.48550\/arxiv\.(.+)$/i.exec(item.id || "")?.[1];
    const arxiv = id && citationIdentifier("arXiv:" + id);
    return arxiv?.type === "arxiv"
      ? [
          {
            arxiv: arxiv.value,
            title: item.attributes?.titles?.[0]?.title,
            family: item.attributes?.creators?.[0]?.familyName,
          },
        ]
      : [];
  });
  return uniqueTitleMatch(records, title, context)?.arxiv;
}

export const CITATION_STYLES = [
  { id: "mla", label: "MLA", style: "modern-language-association" },
  { id: "apa", label: "APA", style: "apa" },
  { id: "iso", label: "ISO 690", style: "iso690-author-date-en" },
];
export const CITATION_EXPORTS = [
  { id: "bibtex", label: "BibTeX", format: "bibtex", extension: "bib" },
  { id: "endnote", label: "EndNote", format: "ris", extension: "ris" },
  { id: "refman", label: "RefMan", format: "ris", extension: "ris" },
  { id: "refworks", label: "RefWorks", format: "ris", extension: "ris" },
];

// 値の中のカンマ、入れ子の波括弧、引用符は保持し、フィールドの区切りだけを改行する。
export function formatBibtex(value) {
  const text = value.trim();
  const head = /^(@[a-z]+\s*)([{(])/i.exec(text);
  if (!head || /^@(comment|string|preamble)\b/i.test(text)) return text;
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
    return text;
  const [key, ...fields] = parts;
  return `${head[1]}${open}${key},\n${fields
    .filter(Boolean)
    .map((field) => `  ${field}`)
    .join(",\n")}\n${close}`;
}

export function createCitationService({
  fetch: fetcher = globalThis.fetch,
} = {}) {
  const cache = new Map(),
    records = new Map();
  function cached(key, work) {
    if (!cache.has(key))
      cache.set(
        key,
        Promise.resolve()
          .then(work)
          .catch((error) => {
            cache.delete(key);
            throw error;
          })
      );
    return cache.get(key);
  }
  async function request(url, accept) {
    let response;
    try {
      response = await fetcher(url, {
        headers: { Accept: accept },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new Error(
        "書誌情報サービスに接続できませんでした。しばらくして再試行してください"
      );
    }
    if (!response.ok)
      throw new Error(
        `書誌情報を取得できませんでした（HTTP ${response.status}）`
      );
    const text = (await response.text()).trim();
    if (
      !text ||
      (accept !== "text/html" && /^\s*(?:<!doctype|<html)/i.test(text))
    )
      throw new Error("書誌情報サービスから有効な引用が返りませんでした");
    return text;
  }
  const doiUrl = (doi) =>
    "https://doi.org/" + doi.split("/").map(encodeURIComponent).join("/");

  async function findByTitle(title, context) {
    let failed = 0;
    const crossref = new URL("https://api.crossref.org/works");
    crossref.searchParams.set("query.title", title);
    crossref.searchParams.set("rows", "10");
    crossref.searchParams.set("select", "DOI,title,type,author");
    try {
      const result = JSON.parse(
        await request(crossref.href, "application/json")
      );
      const doi = matchingCrossrefTitle(
        result.message?.items || [],
        title,
        context
      );
      if (doi) return { type: "doi", value: doi };
    } catch {
      failed++;
    }
    // arXivのDOIはDataCiteに登録されている。題名の語句検索で候補を絞る。
    const datacite = new URL("https://api.datacite.org/dois");
    datacite.searchParams.set(
      "query",
      `titles.title:"${title.replace(/["\\]/g, " ")}"`
    );
    datacite.searchParams.set("client-id", "arxiv.content");
    datacite.searchParams.set("sort", "relevance");
    datacite.searchParams.set("page[size]", "25");
    try {
      const result = JSON.parse(
        await request(datacite.href, "application/vnd.api+json")
      );
      const arxiv = matchingArxivTitle(result.data || [], title, context);
      if (arxiv) return { type: "arxiv", value: arxiv };
    } catch {
      failed++;
    }
    // 片方でも失敗していれば「一致なし」とは言えない。
    if (failed)
      throw new Error(
        failed === 2
          ? "書誌情報サービスから応答を得られませんでした。しばらくして再試行してください"
          : "一部の書誌情報サービスから応答を得られず、照合を完了できませんでした。しばらくして再試行してください"
      );
    return null;
  }

  async function resolveTitle({ titles, value, context = "" }) {
    const candidates = (titles?.length ? titles : [value])
      .map(titleCandidate)
      .filter(Boolean);
    if (!candidates.length)
      throw new Error("DOI・arXiv ID、または論文の題名を入力してください");
    const key = candidates.map(normalized).join("|");
    return cached(`title:${key}:${words(context).join(" ")}`, async () => {
      for (const title of candidates) {
        const found = await findByTitle(title, context);
        if (!found) continue;
        const result = await resolve(found);
        return { ...result, version: `題名から照合・${result.version}` };
      }
      throw new Error(
        "題名に一致する論文を特定できませんでした。DOIまたはarXiv IDを入力してください"
      );
    });
  }

  async function resolve(identifier) {
    if (identifier?.type === "title") return resolveTitle(identifier);
    const parsed = citationIdentifier(
      typeof identifier === "string" ? identifier : identifier?.value
    );
    const id =
      parsed &&
      (typeof identifier === "string" || identifier?.type === parsed.type)
        ? parsed
        : null;
    if (!id) throw new Error("DOIまたはarXiv IDを入力してください");
    return cached(`resolve:${id.type}:${id.value.toLowerCase()}`, async () => {
      let doi = id.value,
        version = "DOI登録情報",
        metadata;
      if (id.type === "arxiv") {
        doi = `10.48550/arXiv.${baseArxiv(id.value)}`;
        version = "arXiv版";
        try {
          const arxiv = parseArxivMetadata(
            await request(
              "https://arxiv.org/abs/" + baseArxiv(id.value),
              "text/html"
            )
          );
          const explicit = citationIdentifier(arxiv.doi);
          if (explicit?.type === "doi") {
            doi = explicit.value;
            version = "出版版";
          } else if (arxiv.title && arxiv.authors.length) {
            const url = new URL("https://api.crossref.org/works");
            url.searchParams.set("query.title", arxiv.title);
            url.searchParams.set("rows", "5");
            const result = JSON.parse(
              await request(url.href, "application/json")
            );
            const match = matchingPublication(
              result.message?.items || [],
              arxiv
            );
            if (match) {
              doi = match.DOI;
              version = "出版版（Crossref）";
              // The title/author/year match already verified this Crossref
              // record. Reuse it instead of fetching the same DOI metadata.
              // Human-readable styles and exports still come from the DOI service.
              metadata = { ...match, title: plain(match.title[0]) };
            }
          }
        } catch {
          /* 出版版を照合できなければ、識別子の確かなarXiv版を引用する */
        }
      }
      try {
        metadata ??= JSON.parse(
          await request(doiUrl(doi), "application/vnd.citationstyles.csl+json")
        );
      } catch (error) {
        throw new Error(
          /書誌情報/.test(error.message)
            ? error.message
            : "書誌情報の形式を読み取れませんでした",
          { cause: error }
        );
      }
      if (
        !plain(metadata.title) ||
        String(metadata.DOI || "").toLowerCase() !== doi.toLowerCase()
      )
        throw new Error("対象論文の書誌情報を確認できませんでした");
      records.set(doi.toLowerCase(), metadata);
      return { doi, title: plain(metadata.title), version, metadata };
    });
  }

  function formatted(doi, style) {
    const entry = CITATION_STYLES.find((item) => item.id === style);
    if (!entry) return Promise.reject(new Error("未対応の引用形式です"));
    return cached(`style:${doi.toLowerCase()}:${style}`, async () => {
      let text = await request(
        doiUrl(doi),
        `text/x-bibliography; style=${entry.style}; locale=en-US`
      );
      const metadata = records.get(doi.toLowerCase());
      // DOIサービスは同じAcceptでもHTMLを返すことがある。画面・コピーとも本文だけに揃える。
      text = decodeEntities(plain(text.replace(/<\/(?:div|p|li)>/gi, " ")));
      // 一部のISOスタイルは書誌情報のabstractも末尾へ出力する。既知の要旨だけを除く。
      const abstract = decodeEntities(plain(metadata?.abstract));
      if (abstract.length > 40) text = text.replace(abstract, "").trim();
      // Crossrefの空のeditorレコードが生む、名前のない編集者表記だけを除く。
      if (
        metadata &&
        !metadata.editor?.some((person) =>
          plain(person.family || person.given || person.literal)
        )
      ) {
        text = text
          .replace(/, edited by\s*,/gi, ",")
          .replace(/\s+\(ed\.\),/g, "");
      }
      return text;
    });
  }
  function exported(doi, format) {
    const accepts = {
      bibtex: "application/x-bibtex",
      ris: "application/x-research-info-systems",
    };
    if (!accepts[format])
      return Promise.reject(new Error("未対応の出力形式です"));
    return cached(`export:${doi.toLowerCase()}:${format}`, async () => {
      const text = await request(doiUrl(doi), accepts[format]);
      return format === "bibtex" ? formatBibtex(text) : text;
    });
  }
  return { resolve, formatted, exported };
}
