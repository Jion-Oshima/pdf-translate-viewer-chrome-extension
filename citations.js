// 公開された識別子と書誌情報だけを使う。PDF本文・APIキー・Cookieは送らない。
import {
  bibtexFromRecord,
  bibtexRecord,
  cvfConference,
  cvfIndexDays,
  cvfIndexEntries,
  cvfPaperPage,
  extractVenueBibtex,
  formatRecord,
  layoutBibtex,
  openAlexRecord,
  risFromRecord,
  splitBibtex,
  venueIdentifier,
  jmlrIndexEntries,
  jmlrVolume,
  neuripsIndexEntries,
  venueFromLocations,
  venueLabel,
} from "./local-citations.js";
export { venueIdentifier };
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
// arXivに出た年。新しいIDは「2301.08243」、古いIDは「math/0701001」の形。
export function arxivYear(id) {
  const m =
    /^(\d{2})(\d{2})\.\d{4,5}$/.exec(id) || /\/(\d{2})(\d{2})\d{3}$/.exec(id);
  if (!m || +m[2] < 1 || +m[2] > 12) return null;
  return +m[1] >= 91 ? 1900 + +m[1] : 2000 + +m[1];
}
// arXivの著者名（「姓, 名」または「名 姓」）の姓。
const familyOf = (name) =>
  normalized(
    String(name || "").includes(",")
      ? String(name).split(",")[0]
      : String(name || "")
          .trim()
          .split(/\s+/)
          .pop()
  );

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
    // A DOI in a URL query (…?id=10.x/y&type=printable) ends at the next parameter.
    let id = doi[0].replace(/&[A-Za-z_][\w.-]*=.*$/, "").replace(/[.,;]+$/, "");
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
  // PDFの文字では「Behind:Isotropic」のように記号の後ろの空白が抜けることがある。
  // 語のまとまりで探すサービスでも一致するよう、空白を補う。
  const title = plain(value).replace(/([:;?!])(?=[A-Za-z])/g, "$1 ");
  return normalized(title).length >= MIN_TITLE &&
    title.length <= 500 &&
    !/\.(pdf|docx?|tex|dvi|ps)$/i.test(title) &&
    !/^(microsoft\s+(word|powerpoint)\s*-|untitled\b)/i.test(title) &&
    /\s/.test(title)
    ? title
    : null;
};

// 1ページ目の上半分で、いちばん大きな横書きの文字の並びを題名とみなす。
// 回転した文字（arXivの欄外の表示など）と、小さな上付きの記号は除く。
export function firstPageTitle(items, pageHeight, pageBottom = 0) {
  // 同じ行の断片をつなぐ。スモールキャップス（ICLRなど）は大きさの違う断片に分かれる。
  const lines = [];
  for (const item of items || []) {
    const t = item?.transform;
    if (!item?.str?.trim()) continue;
    const horizontal =
      Array.isArray(t) && !t[1] && !t[2] && t[0] > 0 && t[3] > 0;
    if (!horizontal || (pageHeight && !(t[5] > pageBottom + pageHeight / 2))) {
      lines.push(null);
      continue;
    }
    const [size, x, y] = [t[3], t[4], t[5]],
      last = lines.at(-1);
    if (last && Math.abs(last.y - y) <= Math.max(last.size, size) * 0.3) {
      const gap = x - last.end > Math.max(last.size, size) * 0.2;
      last.text +=
        gap && !/\s$/.test(last.text) && !/^\s/.test(item.str)
          ? " " + item.str
          : item.str;
      last.size = Math.max(last.size, size);
      last.end = x + (item.width || 0);
    } else lines.push({ text: item.str, size, y, end: x + (item.width || 0) });
  }
  // 同じ大きさで続く行をまとめる。
  const runs = [];
  let run = null;
  for (const line of lines) {
    if (
      line &&
      run &&
      Math.abs(line.size - run.size) <= run.size * 0.05 &&
      run.y - line.y <= line.size * 2.5
    ) {
      run.parts.push(line.text);
      run.y = line.y;
    } else {
      run = line ? { size: line.size, y: line.y, parts: [line.text] } : null;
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

// The PDF's own identifier and title. The title is also used to check that a
// citation found from the URL is for this PDF.
async function pdfIdentifier(pdf) {
  const titles = [];
  let id = null,
    context = "",
    pageDois = [];
  try {
    const { info = {}, metadata } = await pdf.getMetadata();
    for (const value of [
      info.DOI,
      info.Subject,
      info.Keywords,
      metadata?.get("prism:doi"),
      metadata?.get("dc:identifier"),
    ]) {
      for (const entry of Array.isArray(value) ? value : [value])
        id ||= citationIdentifier(entry);
    }
    titles.push(metadata?.get("dc:title"), info.Title);
  } catch {
    /* 識別情報のないPDFもある */
  }
  try {
    const page = await pdf.getPage(1);
    const content = await page.getTextContent();
    context = content.items.map((item) => item.str).join(" ");
    // 本文中の任意の数字をDOIとみなさず、明示された識別子だけを見る。
    id ||= citationIdentifier(
      new RegExp(`arxiv:\\s*(${ARXIV_ID})`, "i").exec(context)?.[0]
    );
    // 返信や訂正の記事は、元の論文のDOIも1ページ目に載せる。違うDOIが
    // 複数あれば、どれがこのPDFのものか決められないので題名で照合する。
    pageDois = [
      ...new Set(
        [
          ...context.matchAll(
            /(?:https?:\/\/(?:dx\.)?doi\.org\/|\bdoi:\s*)10\.\d{4,9}\/[^\s<>]+/gi
          ),
        ]
          .map((m) => citationIdentifier(m[0]))
          .filter((d) => d?.type === "doi")
          .map((d) => d.value.toLowerCase())
      ),
    ];
    const height = page.view?.[3] - page.view?.[1];
    titles.push(
      firstPageTitle(
        content.items,
        height > 0 ? height : 0,
        height > 0 ? page.view[1] : 0
      )
    );
  } catch {
    /* 文字情報のないPDFもある */
  }
  // 識別子がなければ、題名で公開の書誌データベースを照合する。
  // 1ページ目の文字は著者の確認にだけ使い、外部へは送らない。
  const byTitle = titleIdentifier(titles, context);
  const pageDoi =
    pageDois.length === 1 || (pageDois.length && !byTitle)
      ? { type: "doi", value: pageDois[0] }
      : null;
  return {
    id: id || pageDoi || byTitle,
    titles: byTitle?.titles || [],
    jmlrVolume: jmlrVolume(context.slice(0, 3000)),
    // JMLRの巻の一覧と照らし合わせるためだけに使う。外へは送らない。
    head: context.slice(0, 1500),
  };
}

export async function detectCitationIdentifier(fileUrl, pdf) {
  // 会議の論文集のPDFは、公式のBibTeXを優先する。取れなければ従来の方法に戻る。
  const venue = venueIdentifier(fileUrl);
  const fromUrl = citationIdentifier(fileUrl);
  const local = pdf ? await pdfIdentifier(pdf) : { id: null, titles: [] };
  // JMLRのPDFは1ページ目に巻数がある。巻の一覧から題名で公式BibTeXを探す。
  const jmlr =
    !venue && local.jmlrVolume && (local.titles.length || local.head)
      ? {
          type: "jmlr",
          value: String(local.jmlrVolume),
          volume: local.jmlrVolume,
          titles: local.titles,
          head: local.head,
          fallback: fromUrl || local.id || null,
        }
      : null;
  const id = venue
    ? { ...venue, fallback: fromUrl || local.id || null }
    : jmlr || fromUrl || local.id;
  return id ? { ...id, pdfTitles: local.titles } : null;
}

// Does a citation's title match one of the PDF's own titles?
export function titlesAgree(title, pdfTitles = []) {
  // Crossrefなどの題名は「&amp;」のような実体参照を含むことがある。
  const a = normalized(decodeEntities(String(title || "")));
  return (
    !pdfTitles.length ||
    pdfTitles.some((t) => {
      const b = normalized(decodeEntities(String(t || "")));
      const [short, long] = a.length < b.length ? [a, b] : [b, a];
      // 後ろに副題が付いただけなら同じ論文。「Reply to」「Correction:」のように
      // 前に語が付くものは、その論文についての別の記事なので一致としない。
      return short === long || (short.length >= 20 && long.startsWith(short));
    })
  );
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
  return (
    venueIdentifier(value) ||
    citationIdentifier(value) ||
    titleIdentifier([value], "")
  );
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
    // 著者が書く掲載誌の欄（Journal reference）。
    journalRef: decodeEntities(
      plain(/class="tablecell jref"[^>]*>([\s\S]*?)<\/td>/i.exec(html)?.[1])
    ),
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

// OpenAlex lists preprints and published versions as separate works. Prefer a
// unique published one; several published ones are ambiguous.
const NOT_PAPERS = [
  "peer-review",
  "paratext",
  "erratum",
  "retraction",
  "editorial",
  "letter",
  "dataset",
  "supplementary-materials",
  "grant",
  "libguides",
  "reference-entry",
];
export function matchingOpenAlexTitle(works, title, context = "") {
  const records = works
    .filter((work) => !NOT_PAPERS.includes(work.type))
    .map((work) => ({
      work,
      title: work.display_name || work.title,
      family: words(work.authorships?.[0]?.author?.display_name).at(-1) || "",
      preprint:
        work.type === "preprint" ||
        /arxiv/i.test(work.primary_location?.source?.display_name || ""),
    }));
  const published = titleMatches(
    records.filter((r) => !r.preprint),
    title,
    context
  );
  if (published.length)
    return published.length === 1 ? published[0].work : null;
  return (
    uniqueTitleMatch(
      records.filter((r) => r.preprint),
      title,
      context
    )?.work || null
  );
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
  const entry = splitBibtex(text);
  // 複数エントリや不完全なデータは、推測で書き換えない。
  if (!entry) return text;
  return `${entry.head}${entry.open}${entry.key},\n${entry.fields
    .map((field) => `  ${field}`)
    .join(",\n")}\n${entry.close}`;
}

const ARXIV_DOI = /^10\.48550\/arxiv\.(.+)$/i;

// DOIの登録情報から作ったBibTeXを、そのまま表示するURL。
// CrossrefとDataCite（arXiv）以外の登録機関は、DOIのページを開く。
export function registeredBibtexUrl(doi, metadata) {
  const path = doi.split("/").map(encodeURIComponent).join("/");
  if (metadata?.source === "Crossref")
    return `https://api.crossref.org/works/${path}/transform/application/x-bibtex`;
  if (/^10\.48550\//.test(doi))
    return `https://api.datacite.org/application/x-bibtex/${path}`;
  return `https://doi.org/${path}`;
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
  async function request(url, accept, credentials = "omit") {
    let response;
    try {
      response = await fetcher(url, {
        headers: { Accept: accept },
        credentials,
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
    // DOIもarXiv版もない論文（会議の論文集だけにある論文など）。APIキーは使わない。
    const openalex = new URL("https://api.openalex.org/works");
    openalex.searchParams.set("search", title);
    openalex.searchParams.set("per-page", "10");
    openalex.searchParams.set(
      "select",
      "id,doi,display_name,publication_year,type,authorships,primary_location,locations,biblio"
    );
    try {
      const result = JSON.parse(
        await request(openalex.href, "application/json")
      );
      const work = matchingOpenAlexTitle(result.results || [], title, context);
      if (work) {
        const doi = citationIdentifier(work.doi);
        const arxiv = ARXIV_DOI.exec(doi?.value || "")?.[1];
        const found = arxiv
          ? { type: "arxiv", value: arxiv }
          : doi?.type === "doi"
            ? doi
            : {
                type: "local",
                record: openAlexRecord(work),
                source: work.id || "",
              };
        // 会議の論文集・雑誌のページがあれば、その公式BibTeXを優先する。
        const venue = venueFromLocations(work);
        return venue
          ? { ...venue, expectTitle: title, fallback: found }
          : found;
      }
    } catch {
      failed++;
    }
    // どれかが失敗していれば「一致なし」とは言えない。
    if (failed)
      throw new Error(
        failed === 3
          ? "書誌情報サービスから応答を得られませんでした。しばらくして再試行してください"
          : "一部の書誌情報サービスから応答を得られず、照合を完了できませんでした。しばらくして再試行してください"
      );
    return null;
  }

  // 会議の論文集が配る公式のBibTeX。取れなければ、URL・PDFから分かる識別子に戻る。
  // 公式の取得だけをキャッシュする。一時的な失敗のあと、再試行で公式を取り直せるように。
  async function resolveVenue(id) {
    try {
      return await officialVenue(id);
    } catch (error) {
      if (id.fallback) return resolve(id.fallback);
      throw error;
    }
  }
  function officialVenue(id) {
    return cached(`venue:${id.value}`, async () => {
      let bibtex = null;
      for (const url of id.sources || [id.value]) {
        try {
          const accept =
            id.site === "openreview"
              ? "application/json"
              : url.endsWith(".bib")
                ? "application/x-bibtex, text/plain;q=0.9, */*;q=0.5"
                : "text/html";
          // OpenReviewはボット確認がある。PDFを開いたときに通った確認の結果（Cookie）を、
          // OpenReview自身への問い合わせにだけ付ける。ほかのサービスには付けない。
          const credentials = id.site === "openreview" ? "include" : "omit";
          bibtex = extractVenueBibtex(
            id.site,
            await request(url, accept, credentials)
          );
          if (bibtex) break;
        } catch {
          /* 次の取得先を試す */
        }
      }
      const record = bibtex && bibtexRecord(bibtex);
      // 査読中・不採択の論文は著者がAnonymousになる。公式の引用として使わない。
      const anonymous =
        record?.authors.length &&
        record.authors.every((a) => /^anonymous$/i.test(a.family || a.literal));
      // 別の論文の公式BibTeXを使わないよう、分かっている題名と比べる。
      const sameTitle =
        !id.expectTitle || titlesAgree(record?.title, [id.expectTitle]);
      if (record?.title && !anonymous && sameTitle) {
        const doi = citationIdentifier(record.doi);
        return {
          title: record.title,
          version: venueLabel(id.site),
          sourceUrl: id.page,
          record,
          // 公式の内容はそのまま。長い要旨だけを外し、1項目1行にそろえる。
          bibtex: layoutBibtex(bibtex, ["abstract"]),
          ...(doi?.type === "doi" && { doi: doi.value }),
        };
      }
      throw new Error(
        "論文集の公式の書誌情報を取得できませんでした。しばらくして再試行するか、DOI・arXiv ID・題名を入力してください"
      );
    });
  }

  // OpenAlexはarXiv版と会議版・雑誌版を1つの論文にまとめ、掲載先の一覧を持つ。
  // arXiv IDで引き、論文集・雑誌のページから公式BibTeXを取る。題名が一致するときだけ使う。
  async function venueOfArxiv(arxivId) {
    try {
      const url = new URL(
        `https://api.openalex.org/works/doi:10.48550/arxiv.${arxivId}`
      );
      url.searchParams.set("select", "display_name,primary_location,locations");
      const work = JSON.parse(await request(url.href, "application/json"));
      const venue = venueFromLocations(work);
      if (!venue || !work.display_name) return null;
      const result = await officialVenue({
        ...venue,
        expectTitle: work.display_name,
      });
      return { ...result, version: `${result.version}（arXiv版から照合）` };
    } catch {
      return null; // 見つからなければ、arXiv版・DOIの出版版を探す従来の方法に戻る。
    }
  }

  // JMLRの巻の一覧から、題名が完全に一致する論文の公式BibTeXを探す。
  // 題名で見つからなければ、1ページ目の先頭に出てくる一覧の題名を探す（短い題名や、
  // 題名を読み取れなかったPDFのため）。このときは第一著者の姓も1ページ目にあることを確かめる。
  async function jmlrVenue(volume, titles, head = "") {
    try {
      const html = await cached(`jmlr-index:${volume}`, () =>
        request(`https://jmlr.org/papers/v${volume}/`, "text/html")
      );
      const entries = jmlrIndexEntries(html);
      const wanted = titles.map(normalized);
      let hits = entries.filter((e) => wanted.includes(normalized(e.title)));
      const page = normalized(head);
      const fromHead = !hits.length && page.length > 0;
      if (fromHead)
        hits = entries.filter((e) => {
          const t = normalized(e.title);
          return t.length >= 8 && page.includes(t);
        });
      if (hits.length !== 1) return null;
      const official = await officialVenue({
        ...venueIdentifier(
          `https://jmlr.org/papers/v${hits[0].volume}/${hits[0].key}.html`
        ),
        expectTitle: hits[0].title,
      });
      const family = normalized(official.record?.authors?.[0]?.family);
      return !fromHead || (family && page.includes(family)) ? official : null;
    } catch {
      return null;
    }
  }
  // JMLRの論文は、arXivのページに掲載誌が書かれていないことが多い。arXivに出た年から
  // 5年後までの巻の一覧を見て、題名が完全に一致し、第一著者の姓も同じ論文の公式BibTeXを使う。
  async function jmlrNearArxiv(arxivId, arxiv) {
    const year = arxivYear(arxivId);
    if (!year || !arxiv.title || !arxiv.authors?.length) return null;
    const first = Math.max(1, year - 1999); // 第1巻は2000年
    const lists = await Promise.all(
      Array.from({ length: 6 }, (_, i) => first + i).map((volume) =>
        cached(`jmlr-index:${volume}`, () =>
          request(`https://jmlr.org/papers/v${volume}/`, "text/html")
        ).catch(() => "")
      )
    );
    const wanted = normalized(arxiv.title);
    const hits = lists
      .flatMap(jmlrIndexEntries)
      .filter((e) => normalized(e.title) === wanted);
    if (hits.length !== 1) return null;
    try {
      const official = await officialVenue({
        ...venueIdentifier(
          `https://jmlr.org/papers/v${hits[0].volume}/${hits[0].key}.html`
        ),
        expectTitle: hits[0].title,
      });
      const family = official.record?.authors?.[0]?.family;
      return family && normalized(family) === familyOf(arxiv.authors[0])
        ? official
        : null;
    } catch {
      return null;
    }
  }
  async function resolveJmlr(id) {
    const official = await jmlrVenue(
      id.volume,
      id.titles || [id.value],
      id.head
    );
    if (official) return official;
    if (id.fallback) return resolve(id.fallback);
    throw new Error(
      "JMLRの公式の書誌情報を取得できませんでした。DOI・arXiv ID・題名を入力してください"
    );
  }

  // CVPR・ICCV・WACVはIEEE Xploreにも別のページ番号・DOIの版があり、NeurIPSの
  // DOIの登録は巻の書き方が公式と違う。DOIから会議と年を読み、会議の論文一覧で
  // 題名が完全に一致する論文の公式BibTeXに置き換える。見つからなければnull。
  async function proceedingsVenue(metadata) {
    // Crossrefの題名には「&amp;」のような書き方のまま登録されたものがある。
    const title = plain(decodeEntities(plain(metadata?.title)));
    if (!title) return null;
    try {
      const cvf = cvfConference(metadata.DOI);
      if (cvf) {
        // 論文のページは著者と題名から決まることが多い。外れたら一覧を引く。
        const guess = cvfPaperPage(cvf, metadata.author?.[0]?.family, title);
        if (guess)
          try {
            return await officialVenue({
              ...venueIdentifier(guess),
              expectTitle: title,
            });
          } catch {
            /* 一覧から探す */
          }
        return await indexVenue(await cvfIndex(cvf), title);
      }
      const container = [].concat(metadata["container-title"] || []).join(" ");
      const year = metadata.issued?.["date-parts"]?.[0]?.[0];
      if (/neural information processing systems/i.test(container) && year)
        for (const y of [year, year - 1]) {
          const html = await cached(`neurips-index:${y}`, () =>
            request(
              `https://proceedings.neurips.cc/paper_files/paper/${y}`,
              "text/html"
            )
          );
          const found = await indexVenue(neuripsIndexEntries(html), title);
          if (found) return found;
        }
    } catch {
      /* 公式が取れなければDOIの登録情報を使う */
    }
    return null;
  }
  async function indexVenue(entries, title) {
    const hits = entries.filter(
      (e) => normalized(e.title) === normalized(title)
    );
    if (hits.length !== 1) return null;
    return officialVenue({
      ...venueIdentifier(hits[0].page),
      expectTitle: title,
    });
  }
  function cvfIndex({ conf, year }) {
    return cached(`cvf-index:${conf}${year}`, async () => {
      const base = `https://openaccess.thecvf.com/${conf}${year}`;
      const all = cvfIndexEntries(
        await request(`${base}?day=all`, "text/html")
      );
      if (all.length) return all;
      // 古い年は日ごとのページに分かれている。
      const days = cvfIndexDays(await request(base, "text/html"));
      const lists = await Promise.all(
        days.map((day) => request(day, "text/html"))
      );
      return lists.flatMap(cvfIndexEntries);
    });
  }

  // 取得元のリンクは、BibTeXの元にしたOpenAlexの記録を開く。
  function localResult(record, source) {
    return {
      title: record.title,
      version: "OpenAlexから作成（要確認）",
      sourceUrl: source || record.url,
      record,
      bibtex: formatBibtex(bibtexFromRecord(record)),
    };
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
    if (identifier?.type === "venue") return resolveVenue(identifier);
    if (identifier?.type === "jmlr") return resolveJmlr(identifier);
    if (identifier?.type === "local" && identifier.record?.title)
      return localResult(identifier.record, identifier.source);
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
        // 会議・雑誌に載った論文は、その公式BibTeXを優先する。
        const official = await venueOfArxiv(baseArxiv(id.value));
        if (official) return official;
        doi = `10.48550/arXiv.${baseArxiv(id.value)}`;
        version = "arXiv版";
        try {
          const arxiv = parseArxivMetadata(
            await request(
              "https://arxiv.org/abs/" + baseArxiv(id.value),
              "text/html"
            )
          );
          const volume = jmlrVolume(arxiv.journalRef);
          const jmlr = volume && (await jmlrVenue(volume, [arxiv.title]));
          if (jmlr)
            return { ...jmlr, version: `${jmlr.version}（arXiv版から照合）` };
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
          if (version === "arXiv版") {
            const near = await jmlrNearArxiv(baseArxiv(id.value), arxiv);
            if (near)
              return { ...near, version: `${near.version}（arXiv版から照合）` };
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
      const official = await proceedingsVenue(metadata);
      if (official)
        return { ...official, version: `${official.version}（DOIから照合）` };
      return {
        doi,
        title: plain(metadata.title),
        version,
        metadata,
        sourceUrl:
          version === "arXiv版"
            ? `https://arxiv.org/abs/${baseArxiv(id.value)}`
            : registeredBibtexUrl(doi, metadata),
      };
    });
  }

  // `source` is a DOI or a resolved result. Without a DOI, the styles are built
  // from the official or OpenAlex record; with one, the DOI service is used.
  const sourceParts = (source) =>
    typeof source === "string"
      ? { doi: source, record: null, bibtex: null }
      : {
          doi: source?.doi,
          record: source?.record || null,
          bibtex: source?.bibtex || null,
        };
  function formatted(source, style) {
    const entry = CITATION_STYLES.find((item) => item.id === style);
    if (!entry) return Promise.reject(new Error("未対応の引用形式です"));
    const { doi, record } = sourceParts(source);
    const local = () => formatRecord(record, style);
    if (!doi)
      return record
        ? Promise.resolve().then(local)
        : Promise.reject(new Error("引用情報がありません"));
    const remote = remoteFormatted(doi, entry, style);
    return record ? remote.catch(local) : remote;
  }
  function remoteFormatted(doi, entry, style) {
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
  function exported(source, format) {
    const accepts = {
      bibtex: "application/x-bibtex",
      ris: "application/x-research-info-systems",
    };
    if (!accepts[format])
      return Promise.reject(new Error("未対応の出力形式です"));
    const { doi, record, bibtex } = sourceParts(source);
    // 論文集の公式BibTeXがあれば、DOIの登録情報より優先する。
    if (format === "bibtex" && bibtex) return Promise.resolve(bibtex);
    const local = () =>
      format === "bibtex"
        ? formatBibtex(bibtexFromRecord(record))
        : risFromRecord(record);
    if (!doi)
      return record
        ? Promise.resolve().then(local)
        : Promise.reject(new Error("引用情報がありません"));
    const remote = cached(`export:${doi.toLowerCase()}:${format}`, async () => {
      const text = await request(doiUrl(doi), accepts[format]);
      return format === "bibtex" ? formatBibtex(text) : text;
    });
    return record ? remote.catch(local) : remote;
  }
  return { resolve, formatted, exported };
}
