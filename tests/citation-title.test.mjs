import test from "node:test";
import assert from "node:assert/strict";
import {
  citationQuery,
  createCitationService,
  detectCitationIdentifier,
  firstPageTitle,
  matchingArxivTitle,
  matchingCrossrefTitle,
} from "../src/citations/citations.js";

const title =
  "Self-Supervised Learning from Images with a Joint-Embedding Predictive Architecture";
const item = (str, size, y, rotated = false) => ({
  str,
  transform: rotated ? [0, size, -size, 0, 20, y] : [size, 0, 0, size, 50, y],
});
const pageItems = [
  item("arXiv:2301.08243v3 [cs.CV] 13 Apr 2023", 20, 300, true),
  item("Self-Supervised Learning from Images with a", 14.3, 675),
  item("Joint-Embedding Predictive Architecture", 14.3, 657),
  item("Mahmoud Assran", 10, 619),
  item("1", 7, 623),
  item("Abstract", 12, 560),
  item("Figure 1. A very large figure label in the lower half", 30, 200),
];

test("small-caps titles split into differently sized pieces are joined", () => {
  // ICLR: "AN IMAGE IS WORTH 16X16 WORDS:" drawn as 17.2pt capitals + 13.8pt small caps.
  const piece = (str, size, x, y, width) => ({
    str,
    width,
    transform: [size, 0, 0, size, x, y],
  });
  const items = [
    piece("Published as a conference paper at ICLR 2021", 10, 108, 757, 200),
    piece("A", 17.2, 108, 698, 12),
    piece("N", 13.8, 120, 698, 10),
    piece("I", 17.2, 136, 698, 6),
    piece("MAGE IS", 13.8, 142, 698, 60),
    piece("W", 17.2, 208, 698, 16),
    piece("ORTH 16X16 W", 13.8, 224, 698, 100),
    piece("ORDS", 13.8, 324, 698, 40),
    piece(":", 17.2, 364, 698, 4),
    piece("T", 17.2, 108, 679, 11),
    piece("RANSFORMERS FOR IMAGE RECOGNITION AT SCALE", 13.8, 119, 679, 300),
    piece("Alexey Dosovitskiy", 10, 108, 640, 80),
  ];
  assert.equal(
    firstPageTitle(items, 792),
    "AN IMAGE IS WORTH 16X16 WORDS: TRANSFORMERS FOR IMAGE RECOGNITION AT SCALE"
  );
});

test("first-page title is the largest horizontal run in the upper half", () => {
  assert.equal(firstPageTitle(pageItems, 792), title);
  assert.equal(firstPageTitle([item("Short", 20, 700)], 792), null);
  assert.equal(firstPageTitle([{ str: "no transform" }], 792), null);
  assert.equal(
    firstPageTitle(
      [item("Optimal Trans-", 16, 700), item("port for Images", 16, 680)],
      792
    ),
    "Optimal Trans-port for Images"
  );
});

test("PDFs without identifiers fall back to metadata and first-page titles", async () => {
  const pdf = (info, items) => ({
    getMetadata: async () => ({ info }),
    getPage: async () => ({
      view: [0, 0, 612, 792],
      getTextContent: async () => ({ items }),
    }),
  });
  const id = await detectCitationIdentifier(
    "https://openaccess.thecvf.com/paper.pdf",
    pdf({ Title: "main.pdf" }, pageItems.slice(1))
  );
  assert.equal(id.type, "title");
  assert.equal(id.value, title);
  assert.deepEqual(id.titles, [title]);
  assert.match(id.context, /Mahmoud Assran/);
  const both = await detectCitationIdentifier(
    "",
    pdf({ Title: title.toUpperCase() + " " }, pageItems.slice(1))
  );
  assert.equal(both.titles.length, 1);
  assert.equal(
    await detectCitationIdentifier("", pdf({}, [item("Hello", 10, 700)])),
    null
  );
});

test("manual input accepts identifiers or long titles only", () => {
  assert.deepEqual(citationQuery("2301.08243"), {
    type: "arxiv",
    value: "2301.08243",
  });
  assert.equal(citationQuery(title).type, "title");
  assert.equal(citationQuery("unknown"), null);
  assert.equal(citationQuery("transformer"), null);
});

const crossrefItem = (overrides = {}) => ({
  DOI: "10.1109/CVPR52729.2023.01499",
  type: "proceedings-article",
  title: [title.replace("from", "From")],
  author: [{ family: "Assran" }],
  ...overrides,
});

test("Crossref title matches need the exact title, a verified author and uniqueness", () => {
  const page = "Mahmoud Assran Quentin Duval";
  assert.equal(
    matchingCrossrefTitle([crossrefItem()], title, page),
    "10.1109/CVPR52729.2023.01499"
  );
  assert.equal(
    matchingCrossrefTitle(
      [crossrefItem({ author: [{ family: "Other" }] })],
      title,
      page
    ),
    undefined
  );
  assert.equal(
    matchingCrossrefTitle(
      [crossrefItem({ title: [title + " v2"] })],
      title,
      page
    ),
    undefined
  );
  // A published version is preferred over a preprint with the same title.
  assert.equal(
    matchingCrossrefTitle(
      [
        crossrefItem({ DOI: "10.31219/osf.io/abc", type: "posted-content" }),
        crossrefItem(),
      ],
      title,
      page
    ),
    "10.1109/CVPR52729.2023.01499"
  );
  // Two published records with the same title are ambiguous.
  assert.equal(
    matchingCrossrefTitle(
      [crossrefItem(), crossrefItem({ DOI: "10.1007/other" })],
      title,
      page
    ),
    undefined
  );
  // Manual titles have no page text, so only the title and uniqueness are checked.
  assert.equal(
    matchingCrossrefTitle([crossrefItem({ author: [] })], title),
    "10.1109/CVPR52729.2023.01499"
  );
});

const dataciteItem = (id, t, family) => ({
  id,
  attributes: { titles: [{ title: t }], creators: [{ familyName: family }] },
});

test("arXiv title matches come from DataCite arXiv DOIs", () => {
  const items = [
    dataciteItem(
      "10.48550/arxiv.2606.02332",
      "Forget Attention: Attention Is All You Need",
      "Shin"
    ),
    dataciteItem(
      "10.48550/arxiv.1706.03762",
      "Attention Is All You Need",
      "Vaswani"
    ),
  ];
  assert.equal(
    matchingArxivTitle(items, "Attention is All you Need", "Ashish Vaswani"),
    "1706.03762"
  );
  assert.equal(
    matchingArxivTitle(items, "Attention is All you Need", "Someone"),
    undefined
  );
  assert.equal(
    matchingArxivTitle(
      [
        dataciteItem(
          "10.5281/zenodo.1",
          "Attention Is All You Need",
          "Vaswani"
        ),
      ],
      "Attention is All you Need"
    ),
    undefined
  );
});

function titleService(routes) {
  const calls = [];
  const service = createCitationService({
    fetch: async (url, options) => {
      calls.push({ url, options });
      for (const [prefix, body] of routes)
        if (url.startsWith(prefix))
          return body instanceof Response
            ? body
            : new Response(JSON.stringify(body));
      throw new Error("unexpected " + url);
    },
  });
  return { service, calls };
}

test("title lookup resolves Crossref DOIs and sends only the title", async () => {
  const doi = "10.1109/CVPR52729.2023.01499";
  const { service, calls } = titleService([
    [
      "https://api.crossref.org/works?",
      { message: { items: [crossrefItem()] } },
    ],
    ["https://doi.org/", { DOI: doi.toLowerCase(), title }],
  ]);
  const id = {
    type: "title",
    value: title,
    titles: [title],
    context: "secret body Assran",
  };
  const result = await service.resolve(id);
  assert.equal(result.doi, doi);
  assert.equal(result.version, "題名から照合・DOI登録情報");
  assert.equal(await service.resolve(id), result);
  // An IEEE CVPR DOI is looked up on the CVF paper list; without a match the
  // DOI record is used.
  assert.equal(calls.length, 3);
  assert.match(calls[2].url, /^https:\/\/openaccess\.thecvf\.com\/CVPR2023/);
  for (const { url, options } of calls) {
    assert.doesNotMatch(url, /secret/);
    assert.equal(options.credentials, "omit");
    assert.equal(options.body, undefined);
  }
  assert.equal(new URL(calls[0].url).searchParams.get("query.title"), title);
});

test("title lookup falls back to arXiv, then reports no match or no connection", async () => {
  const arxivDoi = "10.48550/arXiv.1706.03762";
  const { service, calls } = titleService([
    ["https://api.crossref.org/works?query.title", { message: { items: [] } }],
    [
      "https://api.datacite.org/",
      {
        data: [
          dataciteItem(
            arxivDoi.toLowerCase(),
            "Attention Is All You Need",
            "Vaswani"
          ),
        ],
      },
    ],
    ["https://arxiv.org/abs/", new Response("offline", { status: 503 })],
    [
      "https://doi.org/",
      { DOI: arxivDoi.toLowerCase(), title: "Attention Is All You Need" },
    ],
  ]);
  const result = await service.resolve({
    type: "title",
    value: '"Attention" is All you Need',
    titles: ["Attention is All you Need"],
    context: "Ashish Vaswani",
  });
  assert.equal(result.doi, arxivDoi);
  assert.equal(result.version, "題名から照合・arXiv版");
  const query = new URL(calls[1].url).searchParams;
  assert.equal(query.get("query"), 'titles.title:"Attention is All you Need"');
  assert.equal(query.get("client-id"), "arxiv.content");

  const none = titleService([
    ["https://api.crossref.org/", { message: { items: [] } }],
    ["https://api.datacite.org/", { data: [] }],
    ["https://api.openalex.org/", { results: [] }],
  ]);
  await assert.rejects(
    none.service.resolve(citationQuery(title)),
    /特定できません/
  );
  const offline = titleService([]);
  await assert.rejects(
    offline.service.resolve(citationQuery(title)),
    /応答を得られませんでした/
  );
  // One service down must not look like "no such paper".
  const partial = titleService([
    ["https://api.crossref.org/", new Response("busy", { status: 503 })],
    ["https://api.datacite.org/", { data: [] }],
  ]);
  await assert.rejects(
    partial.service.resolve(citationQuery(title)),
    /一部の書誌情報サービス/
  );
});

test("review fixes: entities, whole-word surnames, ambiguity and non-paper types", () => {
  const amp = "Questions & Answers about Deep Learning Models";
  assert.equal(
    matchingCrossrefTitle(
      [
        crossrefItem({
          title: ["Questions &amp; Answers about Deep Learning Models"],
          author: [{ family: "Li" }],
        }),
      ],
      amp,
      "Wei Li1, Jun Wu"
    ),
    "10.1109/CVPR52729.2023.01499"
  );
  // "Li" inside "likely" is not the author.
  assert.equal(
    matchingCrossrefTitle(
      [crossrefItem({ author: [{ family: "Li" }] })],
      title,
      "Written by Zhang, likely results"
    ),
    undefined
  );
  assert.equal(
    matchingCrossrefTitle(
      [crossrefItem({ author: [{ family: "van der Maaten" }] })],
      title,
      "Laurens van der Maaten"
    ),
    "10.1109/CVPR52729.2023.01499"
  );
  // Two published versions stay ambiguous instead of falling back to a preprint.
  assert.equal(
    matchingCrossrefTitle(
      [
        crossrefItem(),
        crossrefItem({ DOI: "10.1007/other", type: "journal-article" }),
        crossrefItem({ DOI: "10.31219/osf.io/abc", type: "posted-content" }),
      ],
      title,
      "Assran"
    ),
    undefined
  );
  assert.equal(
    matchingCrossrefTitle(
      [crossrefItem({ DOI: "10.5555/review", type: "peer-review" })],
      title,
      "Assran"
    ),
    undefined
  );
});

test("a short logo larger than the title does not hide the title", () => {
  assert.equal(
    firstPageTitle([item("ACM", 30, 750), ...pageItems.slice(1)], 792),
    title
  );
  // Pages whose box does not start at zero use the page offset.
  assert.equal(
    firstPageTitle(
      [item("Self-Supervised Learning from Images with a", 14, 900)],
      792,
      200
    ),
    "Self-Supervised Learning from Images with a"
  );
});

test("word-processor metadata titles are not used as paper titles", async () => {
  const pdf = (Title) => ({
    getMetadata: async () => ({ info: { Title } }),
    getPage: async () => ({
      view: [0, 0, 612, 792],
      getTextContent: async () => ({ items: [] }),
    }),
  });
  for (const t of [
    "Microsoft Word - final paper version 3",
    "Untitled document number one",
    "camera ready version.docx",
  ])
    assert.equal(await detectCitationIdentifier("", pdf(t)), null, t);
});
