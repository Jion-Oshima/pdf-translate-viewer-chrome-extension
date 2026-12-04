// Freeze a random sample of papers and their ground-truth BibTeX before any
// evaluation run. The truth is each venue's own official BibTeX (Crossref's
// record for PLOS, which has no other official BibTeX). The arXiv ID, when the
// paper has one, is looked up here so the evaluation can open the arXiv PDF.
//
//   node scripts/evaluation/bibliography-sample.mjs --output sample.json [--seed N] [--set recent]
//
// The fixed seed makes the sample reproducible; the index pages can change.
// `--set recent` draws from 2024 and 2025 proceedings instead of 2018-2023.
import { writeFile } from "node:fs/promises";
import { bibtexRecord } from "../../src/citations/local-citations.js";

const args = process.argv.slice(2);
const output = args[args.indexOf("--output") + 1];
if (!args.includes("--output") || !output) {
  console.error("usage: bibliography-sample.mjs --output sample.json");
  process.exit(2);
}
const SEED = Number(
  args.includes("--seed") ? args[args.indexOf("--seed") + 1] : 20261202
);

// Each source: index pages, how to read paper links from them, how to get the
// official BibTeX, the venue words a correct citation must contain, and count.
const SET = args.includes("--set") ? args[args.indexOf("--set") + 1] : "main";
const NEURIPS = (year, count = 6) => ({
  venue: "NeurIPS",
  label: `NeurIPS ${year}`,
  index: [`https://proceedings.neurips.cc/paper_files/paper/${year}`],
  links: (html) =>
    [
      ...html.matchAll(
        /href="(\/paper_files\/paper\/\d+\/hash\/([0-9a-f]{32})-Abstract(-Conference)?\.html)"/g
      ),
    ].map((m) => ({
      pdf: `https://proceedings.neurips.cc/paper_files/paper/${year}/file/${m[2]}-Paper${m[3] || ""}.pdf`,
      truth: `https://proceedings.neurips.cc/paper_files/paper/${year}/file/${m[2]}-Bibtex${m[3] || ""}.bib`,
    })),
  keywords: ["neural information processing systems"],
  count,
});
// Newer PMLR volumes keep the PDFs on GitHub (raw.githubusercontent.com).
const PMLR = (volume, year, count = 5) => ({
  venue: "ICML",
  label: `ICML ${year} (PMLR v${volume})`,
  index: [`https://proceedings.mlr.press/v${volume}/`],
  links: (html) =>
    [
      ...html.matchAll(
        new RegExp(
          `href="(https?://proceedings\\.mlr\\.press/v${volume}/([^"/]+)/\\2\\.pdf|https://raw\\.githubusercontent\\.com/mlresearch/v${volume}/main/assets/([^"/]+)/\\3\\.pdf)"`,
          "g"
        )
      ),
    ].map((m) => {
      const key = m[2] || m[3];
      return {
        pdf: m[2]
          ? `https://proceedings.mlr.press/v${volume}/${key}/${key}.pdf`
          : m[1],
        truth: `https://proceedings.mlr.press/v${volume}/${key}.html`,
        truthKind: "pmlr-html",
      };
    }),
  keywords: ["international conference on machine learning"],
  count,
});
const CVF = (conf, year, index, count = 4) => ({
  venue: conf,
  label: `${conf} ${year} (CVF)`,
  index,
  links: (html) =>
    [
      ...html.matchAll(
        /href="\/?((?:content\/[A-Z]+\d{4}|content_[A-Za-z]+_\d{4})\/papers\/[^"]+_paper\.pdf)"/g
      ),
    ].map((m) => ({
      pdf: `https://openaccess.thecvf.com/${m[1]}`,
      truth: `https://openaccess.thecvf.com/${m[1].replace("/papers/", "/html/").replace(/\.pdf$/, ".html")}`,
      truthKind: "cvf-html",
    })),
  keywords:
    conf === "CVPR"
      ? ["computer vision and pattern recognition"]
      : ["international conference on computer vision"],
  count,
});
const ACL = (volume, label, keywords, count = 4) => ({
  venue: "ACL",
  label,
  index: [`https://aclanthology.org/volumes/${volume}/`],
  links: (html) =>
    [
      ...new Set(
        [
          ...html.matchAll(
            /(?:https:\/\/aclanthology\.org)?\/((?:[A-Z]\d{2}-\d{4})|(?:\d{4}\.[a-z0-9-]+\.\d+))\.pdf/g
          ),
        ].map((m) => m[1])
      ),
    ]
      .filter((id) => !/\.0$|-\d000$/.test(id)) // front matter
      .map((id) => ({
        pdf: `https://aclanthology.org/${id}.pdf`,
        truth: `https://aclanthology.org/${id}.bib`,
      })),
  keywords,
  count,
});
const JMLR = (volume) => ({
  venue: "JMLR",
  label: `JMLR v${volume}`,
  index: [`https://jmlr.org/papers/v${volume}/`],
  links: (html) =>
    [
      ...new Set(
        [...html.matchAll(/href=['"]?\/papers\/v\d+\/([^'"\s>/]+)\.bib/g)].map(
          (m) => m[1]
        )
      ),
    ].map((id) => ({
      pdf: `https://jmlr.org/papers/volume${volume}/${id}/${id}.pdf`,
      truth: `https://jmlr.org/papers/v${volume}/${id}.bib`,
    })),
  keywords: ["journal of machine learning research"],
  count: 5,
});
const PLOS = {
  venue: "PLOS",
  label: "PLOS Computational Biology",
  index: [0, 2000, 4000, 6000, 8000].map(
    (start) =>
      `https://api.plos.org/search?q=journal_key:PLoSCompBiol%20AND%20doc_type:full&fl=id&rows=100&start=${start}&wt=json`
  ),
  links: (json) =>
    (JSON.parse(json).response?.docs || [])
      .map((d) => d.id)
      .filter((id) => /^10\.1371\/journal\.pcbi\.\d+$/.test(id))
      .map((doi) => ({
        pdf: `https://journals.plos.org/ploscompbiol/article/file?id=${doi}&type=printable`,
        truth: `https://doi.org/${doi}`,
        truthKind: "doi",
      })),
  keywords: ["plos computational biology"],
  count: 16,
};

const MAIN = [
  NEURIPS(2019),
  NEURIPS(2021),
  NEURIPS(2023),
  PMLR(97, 2019),
  PMLR(139, 2021),
  PMLR(202, 2023),
  CVF(
    "CVPR",
    2018,
    ["2018-06-19", "2018-06-20", "2018-06-21"].map(
      (d) => `https://openaccess.thecvf.com/CVPR2018?day=${d}`
    )
  ),
  CVF("CVPR", 2021, ["https://openaccess.thecvf.com/CVPR2021?day=all"]),
  CVF("CVPR", 2023, ["https://openaccess.thecvf.com/CVPR2023?day=all"]),
  CVF(
    "ICCV",
    2019,
    ["2019-10-29", "2019-10-30", "2019-10-31", "2019-11-01"].map(
      (d) => `https://openaccess.thecvf.com/ICCV2019?day=${d}`
    )
  ),
  CVF("ICCV", 2023, ["https://openaccess.thecvf.com/ICCV2023?day=all"]),
  ACL("N19-1", "NAACL 2019", ["north american chapter"]),
  ACL("2020.acl-main", "ACL 2020", [
    "annual meeting of the association for computational linguistics",
  ]),
  ACL("2023.acl-long", "ACL 2023", [
    "annual meeting of the association for computational linguistics",
  ]),
  ACL("2023.emnlp-main", "EMNLP 2023", [
    "empirical methods in natural language processing",
  ]),
  JMLR(15),
  JMLR(20),
  JMLR(23),
  PLOS,
];

const ACL_MAIN = [
  "annual meeting of the association for computational linguistics",
];
const RECENT = [
  NEURIPS(2024, 10),
  PMLR(235, 2024, 6),
  PMLR(267, 2025, 6),
  CVF("CVPR", 2024, ["https://openaccess.thecvf.com/CVPR2024?day=all"], 6),
  CVF("CVPR", 2025, ["https://openaccess.thecvf.com/CVPR2025?day=all"], 6),
  CVF("ICCV", 2025, ["https://openaccess.thecvf.com/ICCV2025?day=all"], 6),
  ACL("2024.acl-long", "ACL 2024", ACL_MAIN, 5),
  ACL("2025.acl-long", "ACL 2025", ACL_MAIN, 5),
  ACL(
    "2024.emnlp-main",
    "EMNLP 2024",
    ["empirical methods in natural language processing"],
    5
  ),
  ACL("2025.naacl-long", "NAACL 2025", ["north american chapter"], 5),
  JMLR(25),
  JMLR(26),
];
const SOURCES = SET === "recent" ? RECENT : MAIN;

let state = SEED;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffle = (items) => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, accept = "*/*") {
  const res = await fetch(url, {
    headers: { Accept: accept },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return res.text();
}
// HTML entities in the PMLR and CVF pages, including numeric ones (&#x27;).
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (all, k) => {
    if (k[0] !== "#")
      return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[
        k.toLowerCase()
      ];
    const n =
      k[1].toLowerCase() === "x"
        ? parseInt(k.slice(2), 16)
        : Number(k.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });

async function truthBibtex(link) {
  if (link.truthKind === "doi")
    return (await get(link.truth, "application/x-bibtex")).trim();
  const body = await get(link.truth);
  if (link.truthKind === "pmlr-html")
    return decode(
      /<code[^>]*id="bibtex"[^>]*>([\s\S]*?)<\/code>/i.exec(body)?.[1] || ""
    ).trim();
  if (link.truthKind === "cvf-html")
    return decode(
      (/class="bibref[^"]*">([\s\S]*?)<\/div>/i.exec(body)?.[1] || "")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, "")
    ).trim();
  return body.trim();
}

const norm = (s) =>
  String(s || "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
// The arXiv version, when one exists, by exact title and first author.
async function arxivId(record) {
  const url = new URL("https://api.datacite.org/dois");
  url.searchParams.set(
    "query",
    `titles.title:"${record.title.replace(/["\\]/g, " ")}"`
  );
  url.searchParams.set("client-id", "arxiv.content");
  url.searchParams.set("page[size]", "25");
  try {
    const data =
      JSON.parse(await get(url.href, "application/vnd.api+json")).data || [];
    const hits = data.filter(
      (d) =>
        norm(d.attributes?.titles?.[0]?.title) === norm(record.title) &&
        norm(d.attributes?.creators?.[0]?.familyName) ===
          norm(record.authors[0]?.family)
    );
    return hits.length === 1
      ? hits[0].id.replace(/^10\.48550\/arxiv\./i, "")
      : null;
  } catch {
    return null;
  }
}

const sample = [];
for (const source of SOURCES) {
  let links = [];
  for (const page of source.index) {
    try {
      links.push(...source.links(await get(page)));
    } catch (error) {
      console.error(`index failed: ${error.message}`);
    }
    await sleep(500);
  }
  links = shuffle([...new Map(links.map((l) => [l.pdf, l])).values()]);
  let taken = 0;
  for (const link of links) {
    if (taken >= source.count) break;
    try {
      const bibtex = await truthBibtex(link);
      const record = bibtexRecord(bibtex);
      if (!record?.title || !record.authors.length) continue;
      sample.push({
        id: `${source.label} #${taken + 1}`,
        venue: source.venue,
        label: source.label,
        pdf: link.pdf,
        truthUrl: link.truth,
        truthBibtex: bibtex,
        keywords: source.keywords,
        arxiv: await arxivId(record),
      });
      taken++;
      console.error(
        `${source.label}: ${taken}/${source.count} ${record.title.slice(0, 60)}`
      );
    } catch (error) {
      console.error(`skip ${link.truth}: ${error.message}`);
    }
    await sleep(700);
  }
}
await writeFile(
  output,
  JSON.stringify(
    { seed: SEED, createdAt: new Date().toISOString(), papers: sample },
    null,
    1
  ) + "\n"
);
console.error(`wrote ${sample.length} papers to ${output}`);
