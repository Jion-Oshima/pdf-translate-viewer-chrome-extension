import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  bibtexFromRecord,
  bibtexRecord,
  extractVenueBibtex,
  formatRecord,
  jmlrIndexEntries,
  jmlrVolume,
  latexText,
  layoutBibtex,
  openAlexRecord,
  risFromRecord,
  splitBibtex,
  venueFromLocations,
  venueIdentifier,
  cvfConference,
  cvfIndexDays,
  cvfIndexEntries,
  cvfPaperPage,
  neuripsIndexEntries,
} from "../src/citations/local-citations.js";
import {
  createCitationService,
  detectCitationIdentifier,
  matchingOpenAlexTitle,
  titlesAgree,
} from "../src/citations/citations.js";

// Official BibTeX as published by each site (PMLR and OpenReview shortened).
const fixtures = JSON.parse(
  readFileSync(new URL("./fixtures/venue-bibtex.json", import.meta.url))
);

test("PDF URLs map to the venue's official BibTeX source", () => {
  const cases = [
    [
      "https://proceedings.neurips.cc/paper_files/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Paper.pdf",
      "neurips",
      "https://proceedings.neurips.cc/paper_files/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Bibtex.bib",
    ],
    [
      "https://proceedings.neurips.cc/paper_files/paper/2023/file/a85b405ed65c6477a4fe8302b5e06ce7-Paper-Conference.pdf",
      "neurips",
      "https://proceedings.neurips.cc/paper_files/paper/2023/file/a85b405ed65c6477a4fe8302b5e06ce7-Bibtex-Conference.bib",
    ],
    [
      "https://proceedings.mlr.press/v139/radford21a/radford21a.pdf",
      "pmlr",
      "https://proceedings.mlr.press/v139/radford21a.html",
    ],
    [
      "https://proceedings.mlr.press/v37/ioffe15.pdf",
      "pmlr",
      "https://proceedings.mlr.press/v37/ioffe15.html",
    ],
    [
      "https://openaccess.thecvf.com/content/CVPR2023/papers/Assran_Self-Supervised_CVPR_2023_paper.pdf",
      "cvf",
      "https://openaccess.thecvf.com/content/CVPR2023/html/Assran_Self-Supervised_CVPR_2023_paper.html",
    ],
    [
      "https://openaccess.thecvf.com/content/CVPR2023W/CLVision/papers/Camuffo_Continual_CVPRW_2023_paper.pdf",
      "cvf",
      "https://openaccess.thecvf.com/content/CVPR2023W/CLVision/html/Camuffo_Continual_CVPRW_2023_paper.html",
    ],
    [
      "https://openaccess.thecvf.com/content_cvpr_2018/papers/Hu_Squeeze-and-Excitation_Networks_CVPR_2018_paper.pdf",
      "cvf",
      "https://openaccess.thecvf.com/content_cvpr_2018/html/Hu_Squeeze-and-Excitation_Networks_CVPR_2018_paper.html",
    ],
    [
      "https://aclanthology.org/N19-1423.pdf",
      "acl",
      "https://aclanthology.org/N19-1423.bib",
    ],
    [
      "https://aclanthology.org/2023.acl-long.1v2.pdf",
      "acl",
      "https://aclanthology.org/2023.acl-long.1.bib",
    ],
    [
      "https://openreview.net/pdf?id=YicbFdNTTy",
      "openreview",
      "https://api2.openreview.net/notes?id=YicbFdNTTy",
    ],
  ];
  for (const [url, site, source] of cases) {
    const id = venueIdentifier(url);
    assert.equal(id?.site, site, url);
    assert.equal(id.value, source, url);
  }
  for (const url of [
    "https://arxiv.org/pdf/2301.08243",
    "https://proceedings.mlr.press/v139/radford21a/radford21a-supp.pdf",
    "https://proceedings.mlr.press/v37/ioffe15-supp.pdf",
    "https://openaccess.thecvf.com/content/CVPR2023/supplemental/x.pdf",
    "file:///paper.pdf",
    "not a url",
  ])
    assert.equal(venueIdentifier(url), null, url);
});

test("official BibTeX is extracted unchanged except the PMLR abstract", () => {
  assert.equal(
    extractVenueBibtex("neurips", fixtures.neurips),
    fixtures.neurips.trim()
  );
  const pmlr = extractVenueBibtex("pmlr", fixtures.pmlrHtml);
  assert.match(pmlr, /^@InProceedings\{pmlr-v139-radford21a,/);
  assert.match(pmlr, /&amp;|& more/);
  const cvf = extractVenueBibtex("cvf", fixtures.cvfHtml);
  assert.doesNotMatch(cvf, /<br/);
  assert.match(cvf, /^@InProceedings\{Hu_2018_CVPR,/);
  assert.match(
    extractVenueBibtex("openreview", fixtures.openreviewJson),
    /dosovitskiy2021an/
  );
  assert.equal(extractVenueBibtex("openreview", "<html>challenge"), null);
  assert.equal(extractVenueBibtex("pmlr", "<html>no bibtex</html>"), null);

  // Every official field survives layout byte for byte, except a dropped abstract.
  const fields = (text) =>
    splitBibtex(text).fields.map((f) =>
      f.replace(/^([A-Za-z][\w:-]*)\s*=\s*/, "$1 = ")
    );
  for (const source of [fixtures.neurips, pmlr, cvf, fixtures.acl]) {
    const laid = layoutBibtex(source, ["abstract"]);
    assert.deepEqual(
      fields(laid),
      fields(source).filter((f) => !f.startsWith("abstract = "))
    );
    assert.equal(splitBibtex(laid).key, splitBibtex(source).key);
  }
});

test("LaTeX names and titles become readable text", () => {
  assert.equal(latexText("Kaiser, \\L ukasz"), "Kaiser, Łukasz");
  assert.equal(latexText("{BERT}: Pre-training"), "BERT: Pre-training");
  assert.equal(latexText("{N}orth {A}merican"), "North American");
  assert.equal(
    latexText("Sch\\\"{o}lkopf and G\\'{e}ron"),
    "Schölkopf and Géron"
  );
  assert.equal(
    latexText("\\textit{Deep} Learning \\& More"),
    "Deep Learning & More"
  );
});

test("records keep official authors, venue, year and pages", () => {
  const neurips = bibtexRecord(fixtures.neurips);
  assert.equal(neurips.kind, "conference");
  assert.equal(neurips.authors.length, 8);
  assert.deepEqual(neurips.authors[6], { family: "Kaiser", given: "Łukasz" });
  assert.equal(
    neurips.container,
    "Advances in Neural Information Processing Systems"
  );
  assert.equal(neurips.year, "2017");
  assert.equal(neurips.pages, "");
  const acl = bibtexRecord(fixtures.acl);
  assert.equal(
    acl.title,
    "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding"
  );
  assert.deepEqual(
    acl.authors.map((a) => a.family),
    ["Devlin", "Chang", "Lee", "Toutanova"]
  );
  assert.equal(acl.pages, "4171–4186");
  assert.equal(acl.month, "June");
  assert.equal(acl.doi, "10.18653/v1/N19-1423");
  const openreview = bibtexRecord(
    extractVenueBibtex("openreview", fixtures.openreviewJson)
  );
  assert.deepEqual(openreview.authors[0], {
    family: "Dosovitskiy",
    given: "Alexey",
  });
});

test("styles and RIS are built from the official record", () => {
  const r = bibtexRecord(fixtures.acl);
  assert.equal(
    formatRecord(r, "mla"),
    "Devlin, Jacob, et al. “BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding.” Proceedings of the 2019 Conference of the North American Chapter of the Association for Computational Linguistics, 2019, pp. 4171–4186. https://doi.org/10.18653/v1/N19-1423."
  );
  assert.equal(
    formatRecord(r, "apa"),
    "Devlin, J., Chang, M.-W., Lee, K., & Toutanova, K. (2019). BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding. In Proceedings of the 2019 Conference of the North American Chapter of the Association for Computational Linguistics (pp. 4171–4186). Association for Computational Linguistics. https://doi.org/10.18653/v1/N19-1423"
  );
  assert.equal(
    formatRecord(r, "iso"),
    "DEVLIN, Jacob, CHANG, Ming-Wei, LEE, Kenton and TOUTANOVA, Kristina, 2019. BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding. In: Proceedings of the 2019 Conference of the North American Chapter of the Association for Computational Linguistics. Association for Computational Linguistics. P. 4171–4186. DOI 10.18653/v1/N19-1423."
  );
  const ris = risFromRecord(r).split("\n");
  assert.deepEqual(ris.slice(0, 2), ["TY  - CPAPER", "AU  - Devlin, Jacob"]);
  assert.ok(ris.includes("SP  - 4171") && ris.includes("EP  - 4186"));
  assert.equal(ris.at(-1), "ER  -");
  assert.throws(() => formatRecord(r, "chicago"), /未対応/);
});

const openAlexWork = {
  id: "https://openalex.org/W1",
  doi: null,
  display_name:
    "Dropout: A Simple Way to Prevent Neural Networks from Overfitting",
  publication_year: 2014,
  type: "article",
  authorships: [
    { author: { display_name: "Nitish Srivastava" } },
    { author: { display_name: "Geoffrey E. Hinton" } },
  ],
  primary_location: {
    landing_page_url: "https://jmlr.org/papers/v15/srivastava14a.html",
    source: {
      display_name: "Journal of Machine Learning Research",
      type: "journal",
    },
  },
  biblio: { volume: "15", issue: "56", first_page: "1929", last_page: "1958" },
};

test("OpenAlex works become records and a valid generated BibTeX", () => {
  const r = openAlexRecord(openAlexWork);
  assert.equal(r.kind, "article");
  assert.deepEqual(r.authors[1], { family: "Hinton", given: "Geoffrey E." });
  assert.equal(r.pages, "1929–1958");
  const bib = bibtexFromRecord(r);
  const entry = splitBibtex(bib);
  assert.equal(entry.type, "article");
  assert.equal(entry.key, "srivastava2014dropout");
  assert.deepEqual(bibtexRecord(bib), r);
  assert.match(
    formatRecord(r, "apa"),
    /Journal of Machine Learning Research, 15\(56\), 1929–1958\./
  );
});

test("OpenAlex matching prefers one published work and refuses ambiguity", () => {
  const title = openAlexWork.display_name;
  const preprint = { ...openAlexWork, id: "W2", type: "preprint" };
  assert.equal(
    matchingOpenAlexTitle([preprint, openAlexWork], title, "Nitish Srivastava")
      .id,
    openAlexWork.id
  );
  assert.equal(
    matchingOpenAlexTitle([openAlexWork, { ...openAlexWork, id: "W3" }], title),
    null
  );
  assert.equal(
    matchingOpenAlexTitle([openAlexWork], title, "Someone Else"),
    null
  );
});

function service(routes) {
  const calls = [];
  return {
    calls,
    service: createCitationService({
      fetch: async (url, options) => {
        calls.push({ url, options });
        for (const [prefix, body] of routes)
          if (url.startsWith(prefix))
            return body instanceof Response ? body : new Response(body);
        throw new Error("offline " + url);
      },
    }),
  };
}

test("venue PDFs use the official BibTeX, with styles built locally when there is no DOI", async () => {
  const id = venueIdentifier(
    "https://proceedings.neurips.cc/paper_files/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Paper.pdf"
  );
  const { service: s, calls } = service([
    ["https://proceedings.neurips.cc/", fixtures.neurips],
  ]);
  const result = await s.resolve(id);
  assert.equal(result.version, "NeurIPS公式");
  assert.equal(result.doi, undefined);
  assert.equal(result.title, "Attention is All you Need");
  assert.equal(
    await s.exported(result, "bibtex"),
    layoutBibtex(fixtures.neurips)
  );
  assert.match(
    await s.formatted(result, "mla"),
    /^Vaswani, Ashish, et al\. “Attention is All you Need\.” Advances in Neural Information Processing Systems, 2017\./
  );
  assert.match(await s.exported(result, "ris"), /^TY {2}- CPAPER/);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.credentials, "omit");
});

test("PMLR drops only its abstract; CVF official BibTeX replaces the IEEE DOI path", async () => {
  const pmlr = venueIdentifier(
    "https://proceedings.mlr.press/v139/radford21a/radford21a.pdf"
  );
  const a = service([["https://proceedings.mlr.press/", fixtures.pmlrHtml]]);
  const bib = await a.service.exported(await a.service.resolve(pmlr), "bibtex");
  assert.doesNotMatch(bib, /abstract/);
  assert.match(bib, /pages = \{8748--8763\}/);

  const cvf = venueIdentifier(
    "https://openaccess.thecvf.com/content_cvpr_2018/papers/Hu_Squeeze-and-Excitation_Networks_CVPR_2018_paper.pdf"
  );
  const b = service([["https://openaccess.thecvf.com/", fixtures.cvfHtml]]);
  const result = await b.service.resolve(cvf);
  assert.equal(result.version, "CVF公式");
  assert.match(
    await b.service.exported(result, "bibtex"),
    /^@InProceedings\{Hu_2018_CVPR,/
  );
  assert.ok(
    b.calls.every(
      (c) => !c.url.includes("doi.org") && !c.url.includes("crossref")
    )
  );
});

test("a venue with a DOI keeps the official BibTeX but uses the DOI service for styles", async () => {
  const id = venueIdentifier("https://aclanthology.org/N19-1423.pdf");
  const { service: s } = service([
    ["https://aclanthology.org/", fixtures.acl],
    ["https://doi.org/", "Devlin, Jacob, et al. Official style."],
  ]);
  const result = await s.resolve(id);
  assert.equal(result.doi, "10.18653/v1/N19-1423");
  assert.equal(
    await s.formatted(result, "mla"),
    "Devlin, Jacob, et al. Official style."
  );
  assert.match(
    await s.exported(result, "bibtex"),
    /^@inproceedings\{devlin-etal-2019-bert,/
  );
});

test("an unreachable venue falls back to the PDF's own identifier", async () => {
  const pdf = {
    getMetadata: async () => ({ info: {} }),
    getPage: async () => ({
      view: [0, 0, 612, 792],
      getTextContent: async () => ({
        items: [{ str: "arXiv:1706.03762v7 [cs.CL]" }],
      }),
    }),
  };
  const id = await detectCitationIdentifier(
    "https://openreview.net/pdf?id=YicbFdNTTy",
    pdf
  );
  assert.equal(id.site, "openreview");
  assert.deepEqual(
    { type: id.fallback.type, value: id.fallback.value },
    { type: "arxiv", value: "1706.03762" }
  );
  const { service: s, calls } = service([
    ["https://api2.openreview.net/", new Response("<html>challenge</html>")],
    ["https://api.openreview.net/", new Response("blocked", { status: 403 })],
    ["https://arxiv.org/abs/", new Response("offline", { status: 503 })],
    [
      "https://doi.org/",
      JSON.stringify({
        DOI: "10.48550/arxiv.1706.03762",
        title: "Attention Is All You Need",
      }),
    ],
  ]);
  const result = await s.resolve(id);
  assert.equal(result.version, "arXiv版");
  // Only OpenReview's own API gets the browser's OpenReview cookies.
  const sent = calls.map((c) => [
    new URL(c.url).hostname,
    c.options.credentials,
  ]);
  assert.deepEqual(
    sent.filter(([h]) => h.endsWith("openreview.net")).map(([, c]) => c),
    ["include", "include"]
  );
  assert.ok(
    sent
      .filter(([h]) => !h.endsWith("openreview.net"))
      .every(([, c]) => c === "omit")
  );
  const offline = service([]);
  await assert.rejects(
    offline.service.resolve({ ...id, fallback: null }),
    /公式の書誌情報/
  );
});

test("title lookup reaches OpenAlex only when Crossref and DataCite find nothing", async () => {
  const { service: s, calls } = service([
    ["https://api.crossref.org/", JSON.stringify({ message: { items: [] } })],
    ["https://api.datacite.org/", JSON.stringify({ data: [] })],
    ["https://api.openalex.org/", JSON.stringify({ results: [openAlexWork] })],
  ]);
  const result = await s.resolve({
    type: "title",
    value: openAlexWork.display_name,
    titles: [openAlexWork.display_name],
    context: "secret Nitish Srivastava",
  });
  assert.equal(result.version, "題名から照合・OpenAlexから作成（要確認）");
  assert.match(
    await s.exported(result, "bibtex"),
    /^@article\{srivastava2014dropout,/
  );
  const openalex = new URL(calls[2].url);
  assert.equal(openalex.searchParams.get("search"), openAlexWork.display_name);
  assert.equal(openalex.searchParams.get("api_key"), null);
  assert.ok(calls.every((c) => !c.url.includes("secret")));
});

test("citations whose title differs from the PDF are flagged", () => {
  const t =
    "Self-Supervised Learning from Images with a Joint-Embedding Predictive Architecture";
  assert.equal(titlesAgree(t, []), true);
  assert.equal(titlesAgree(t, [t.toUpperCase()]), true);
  assert.equal(titlesAgree(t + " (Extended)", [t]), true);
  assert.equal(titlesAgree("Attention Is All You Need", [t]), false);
  // A reply or correction names the original paper after a prefix.
  const original = "Ten Simple Rules for Getting Published";
  assert.equal(titlesAgree(original, [`Reply to “${original}”`]), false);
  assert.equal(titlesAgree(`Correction: ${original}`, [original]), false);
});

test("a first page citing another paper's DOI is matched by its title instead", async () => {
  const page = (text) => ({
    getMetadata: async () => ({ info: {} }),
    getPage: async () => ({
      view: [0, 0, 612, 792],
      getTextContent: async () => ({
        items: [
          {
            str: "Reply to “Ten Simple Rules for Getting Published”",
            transform: [18, 0, 0, 18, 72, 700],
            width: 400,
            height: 18,
          },
          { str: "Eric Grosch", transform: [10, 0, 0, 10, 72, 660] },
          { str: text, transform: [9, 0, 0, 9, 72, 400] },
        ],
      }),
    }),
  });
  const reply = await detectCitationIdentifier(
    "",
    page(
      "In “Ten simple rules” (doi:10.1371/journal.pcbi.0010057) ... Citation: doi:10.1371/journal.pcbi.0030190"
    )
  );
  assert.equal(reply.type, "title");
  const single = await detectCitationIdentifier(
    "",
    page(
      "Citation: doi:10.1371/journal.pcbi.0030190 and again doi:10.1371/JOURNAL.PCBI.0030190"
    )
  );
  assert.deepEqual(
    [single.type, single.value],
    ["doi", "10.1371/journal.pcbi.0030190"]
  );
});

test("review fixes: math, URLs, et al., particles, suffixes, attachments, anonymous", async () => {
  assert.equal(
    latexText("$\\beta$-VAE and R{\\'e}nyi $\\alpha$-Divergence"),
    "β-VAE and Rényi α-Divergence"
  );
  assert.equal(latexText("$\\ell_1$ Regularization"), "ℓ1 Regularization");
  const r = bibtexRecord(
    "@article{k, author={Smith, Jr., John and Ludwig van Beethoven and others}, title={T}, journal={J}, year={2020}, url={http://www.cs.toronto.edu/~hinton/x\\_y}}"
  );
  assert.deepEqual(r.authors[0], {
    family: "Smith",
    given: "John",
    suffix: "Jr.",
  });
  assert.deepEqual(r.authors[1], { family: "van Beethoven", given: "Ludwig" });
  assert.equal(r.authors.length, 2);
  assert.equal(r.etAl, true);
  assert.equal(r.url, "http://www.cs.toronto.edu/~hinton/x_y");
  assert.match(formatRecord(r, "mla"), /^Smith, John, Jr\., et al\. “T\.”/);
  assert.match(
    formatRecord(r, "apa"),
    /^Smith, J\., Jr\., van Beethoven, L\., et al\. \(2020\)/
  );
  assert.match(
    formatRecord(r, "iso"),
    /^SMITH, John, VAN BEETHOVEN, Ludwig et al\., 2020\./
  );
  assert.match(bibtexFromRecord(r), /and others\}/);
  assert.equal(
    venueIdentifier(
      "https://aclanthology.org/2022.naacl-main.1.attachment.pdf"
    ),
    null
  );
  assert.equal(
    venueIdentifier("https://aclanthology.org/2022.naacl-main.1.pdf").value,
    "https://aclanthology.org/2022.naacl-main.1.bib"
  );
  assert.equal(
    venueIdentifier(
      "https://datasets-benchmarks-proceedings.neurips.cc/paper/2021/file/0123456789abcdef0123456789abcdef-Paper-round1.pdf"
    ).value,
    "https://datasets-benchmarks-proceedings.neurips.cc/paper/2021/file/0123456789abcdef0123456789abcdef-Bibtex-round1.bib"
  );
  assert.equal(
    titlesAgree("Q&amp;A Systems for Very Long Scientific Documents", [
      "Q&A Systems for Very Long Scientific Documents",
    ]),
    true
  );

  // An anonymous OpenReview submission is not used as the official citation.
  const id = {
    ...venueIdentifier("https://openreview.net/pdf?id=AbCdEf123"),
    fallback: { type: "arxiv", value: "1706.03762" },
  };
  const anon = JSON.stringify({
    notes: [
      {
        content: {
          _bibtex: {
            value:
              "@inproceedings{anonymous2024x,\ntitle={Some Paper Under Review Here},\nauthor={Anonymous},\nbooktitle={Submitted to ICLR},\nyear={2024}\n}",
          },
        },
      },
    ],
  });
  const { service: s } = service([
    ["https://api2.openreview.net/", anon],
    ["https://arxiv.org/abs/", new Response("offline", { status: 503 })],
    [
      "https://doi.org/",
      JSON.stringify({
        DOI: "10.48550/arxiv.1706.03762",
        title: "Attention Is All You Need",
      }),
    ],
  ]);
  assert.equal((await s.resolve(id)).version, "arXiv版");
});

test("a temporary venue failure is not cached; a retry gets the official BibTeX", async () => {
  let down = true;
  const id = {
    ...venueIdentifier("https://aclanthology.org/N19-1423.pdf"),
    fallback: { type: "doi", value: "10.18653/v1/N19-1423" },
  };
  const s = createCitationService({
    fetch: async (url) => {
      if (url.startsWith("https://aclanthology.org/"))
        return down
          ? new Response("busy", { status: 503 })
          : new Response(fixtures.acl);
      return new Response(
        JSON.stringify({ DOI: "10.18653/v1/n19-1423", title: "BERT" })
      );
    },
  });
  assert.equal((await s.resolve(id)).version, "DOI登録情報");
  down = false;
  assert.equal((await s.resolve(id)).version, "ACL Anthology公式");
});

test("JMLR PDFs and pages map to the official JMLR BibTeX", () => {
  for (const url of [
    "https://jmlr.org/papers/volume15/srivastava14a/srivastava14a.pdf",
    "https://www.jmlr.org/papers/v15/srivastava14a.html",
  ]) {
    const id = venueIdentifier(url);
    assert.equal(id.site, "jmlr", url);
    assert.equal(id.value, "https://jmlr.org/papers/v15/srivastava14a.bib");
  }
  assert.equal(
    venueIdentifier(
      "https://proceedings.neurips.cc/paper_files/paper/2019/hash/8fb21ee7a2207526da55a679f0332de2-Abstract"
    ).value,
    "https://proceedings.neurips.cc/paper_files/paper/2019/file/8fb21ee7a2207526da55a679f0332de2-Bibtex.bib"
  );
});

const conformal = {
  display_name: "Conformal Prediction Under Covariate Shift",
  primary_location: {
    landing_page_url: "http://arxiv.org/abs/1904.06019",
    source: { type: "repository" },
  },
  locations: [
    {
      landing_page_url:
        "https://papers.nips.cc/paper/2019/file/8fb21ee7a2207526da55a679f0332de2-Paper.pdf",
      source: { type: "conference" },
    },
    {
      landing_page_url:
        "https://proceedings.neurips.cc/paper_files/paper/2019/hash/8fb21ee7a2207526da55a679f0332de2-Abstract",
      source: { type: "conference" },
    },
  ],
};
const conformalBib =
  "@inproceedings{NEURIPS2019_8fb21ee7,\n author = {Tibshirani, Ryan J and Foygel Barber, Rina and Candes, Emmanuel and Ramdas, Aaditya},\n booktitle = {Advances in Neural Information Processing Systems},\n title = {Conformal Prediction Under Covariate Shift},\n volume = {32},\n year = {2019}\n}";

test("an arXiv paper published at a venue cites the venue's official BibTeX", async () => {
  assert.match(
    venueFromLocations(conformal).value,
    /^https:\/\/proceedings\.neurips\.cc\//
  );
  const { service: s, calls } = service([
    [
      "https://api.openalex.org/works/doi:10.48550/arxiv.1904.06019",
      JSON.stringify(conformal),
    ],
    ["https://proceedings.neurips.cc/", conformalBib],
  ]);
  const result = await s.resolve("arXiv:1904.06019");
  assert.equal(result.version, "NeurIPS公式（arXiv版から照合）");
  assert.match(await s.exported(result, "bibtex"), /Foygel Barber, Rina/);
  assert.ok(calls.every((c) => !c.url.startsWith("https://arxiv.org/")));
});

test("a venue whose official title differs from the arXiv work is not used", async () => {
  const { service: s } = service([
    [
      "https://api.openalex.org/works/doi:10.48550/arxiv.1904.06019",
      JSON.stringify(conformal),
    ],
    [
      "https://proceedings.neurips.cc/",
      conformalBib.replace(
        "Conformal Prediction Under Covariate Shift",
        "A Different Paper Entirely About Something"
      ),
    ],
    ["https://arxiv.org/abs/", new Response("offline", { status: 503 })],
    [
      "https://doi.org/",
      JSON.stringify({
        DOI: "10.48550/arxiv.1904.06019",
        title: "Conformal Prediction Under Covariate Shift",
      }),
    ],
  ]);
  assert.equal((await s.resolve("arXiv:1904.06019")).version, "arXiv版");
});

test("OpenAlex records use the journal location, not a repository copy", () => {
  const r = openAlexRecord({
    ...openAlexWork,
    primary_location: {
      landing_page_url: "https://repo.example/x",
      source: {
        display_name: "VUBIR (Vrije Universiteit Brussel)",
        type: "repository",
      },
    },
    locations: [
      {
        landing_page_url: "https://example.org/jmlr",
        source: {
          display_name: "Journal of Machine Learning Research",
          type: "journal",
        },
      },
    ],
  });
  assert.equal(r.container, "Journal of Machine Learning Research");
  assert.equal(r.kind, "article");
});

const jmlrIndex = `<dl><dt>Semi-Analytic Resampling in Lasso</dt>
<dd><b><i>Tomoyuki Obuchi, Yoshiyuki Kabashima</i></b>; (70):1&minus;33, 2019.
<br>[<a href='/papers/v20/18-109.html'>abs</a>][<a target=_blank href='/papers/volume20/18-109/18-109.pdf'>pdf</a>][<a href="/papers/v20/18-109.bib">bib</a>]
</dl><dl><dt>Another Paper &amp; Title</dt><dd>[<a href="/papers/v20/18-110.bib">bib</a>]</dl>`;
const jmlrBib =
  "@article{JMLR:v20:18-109,\n  author  = {Tomoyuki Obuchi and Yoshiyuki Kabashima},\n  title   = {Semi-Analytic Resampling in Lasso},\n  journal = {Journal of Machine Learning Research},\n  year    = {2019},\n  volume  = {20},\n  number  = {70},\n  pages   = {1--33}\n}";

test("JMLR volumes are read from first pages and journal references", () => {
  assert.equal(
    jmlrVolume(
      "Journal of Machine Learning Research 20 (2019) 1-33 Submitted 2/18"
    ),
    20
  );
  assert.equal(
    jmlrVolume("Journal of Machine Learning Research 15:283-287, 2014"),
    15
  );
  assert.equal(
    jmlrVolume("We follow the Journal of Machine Learning Research style"),
    null
  );
  assert.deepEqual(jmlrIndexEntries(jmlrIndex), [
    { title: "Semi-Analytic Resampling in Lasso", volume: "20", key: "18-109" },
    { title: "Another Paper & Title", volume: "20", key: "18-110" },
  ]);
});

test("a JMLR PDF without a JMLR URL finds its official BibTeX by volume and title", async () => {
  const pdf = {
    getMetadata: async () => ({ info: {} }),
    getPage: async () => ({
      view: [0, 0, 612, 792],
      getTextContent: async () => ({
        items: [
          {
            str: "Journal of Machine Learning Research 20 (2019) 1-33",
            transform: [9, 0, 0, 9, 90, 740],
          },
          {
            str: "Semi-Analytic Resampling in Lasso",
            transform: [17, 0, 0, 17, 150, 690],
          },
          { str: "Tomoyuki Obuchi", transform: [10, 0, 0, 10, 90, 650] },
        ],
      }),
    }),
  };
  const id = await detectCitationIdentifier("file:///lasso.pdf", pdf);
  assert.equal(id.type, "jmlr");
  assert.equal(id.fallback.type, "title");
  const { service: s } = service([
    ["https://jmlr.org/papers/v20/18-109.bib", jmlrBib],
    ["https://jmlr.org/papers/v20/", jmlrIndex],
  ]);
  const result = await s.resolve(id);
  assert.equal(result.version, "JMLR公式");
  assert.match(
    await s.exported(result, "bibtex"),
    /^@article\{JMLR:v20:18-109,/
  );
});

test("an arXiv paper with a JMLR journal reference cites JMLR", async () => {
  const abs =
    '<meta name="citation_title" content="Semi-Analytic Resampling in Lasso"><meta name="citation_author" content="Obuchi, Tomoyuki"><td class="tablecell jref">Journal of Machine Learning Research 20(70):1-33, 2019</td>';
  const { service: s } = service([
    [
      "https://api.openalex.org/",
      JSON.stringify({
        display_name: "Semi-Analytic Resampling in Lasso",
        locations: [],
      }),
    ],
    ["https://arxiv.org/abs/", abs],
    ["https://jmlr.org/papers/v20/18-109.bib", jmlrBib],
    ["https://jmlr.org/papers/v20/", jmlrIndex],
  ]);
  assert.equal(
    (await s.resolve("arXiv:1802.10254")).version,
    "JMLR公式（arXiv版から照合）"
  );
});

test("IEEE CVPR/ICCV DOIs and NeurIPS DOIs are replaced by the official BibTeX", async () => {
  assert.deepEqual(cvfConference("10.1109/cvpr46437.2021.01617"), {
    conf: "CVPR",
    year: 2021,
  });
  assert.deepEqual(cvfConference("10.1109/ICCV.2019.00123"), {
    conf: "ICCV",
    year: 2019,
  });
  assert.equal(cvfConference("10.1109/TPAMI.2021.1234"), null);
  // CVF names a page by surname and the first ten title words.
  assert.equal(
    cvfPaperPage(
      { conf: "CVPR", year: 2021 },
      "Di Biase",
      "Removing Diffraction Image Artifacts in Under-Display Camera via Dynamic Skip Connection Network"
    ),
    "https://openaccess.thecvf.com/content/CVPR2021/html/Di_Biase_Removing_Diffraction_Image_Artifacts_in_Under-Display_Camera_via_Dynamic_Skip_CVPR_2021_paper.html"
  );
  assert.match(
    cvfPaperPage({ conf: "CVPR", year: 2018 }, "Lee", "A B"),
    /\/content_cvpr_2018\/html\/Lee_A_B_CVPR_2018_paper\.html$/
  );
  assert.deepEqual(
    cvfIndexEntries(
      '<dt class="ptitle"><br><a href="content_cvpr_2018/html/Lee_A_CVPR_2018_paper.html">Bird&#x27;s A</a></dt>'
    ),
    [
      {
        title: "Bird's A",
        page: "https://openaccess.thecvf.com/content_cvpr_2018/html/Lee_A_CVPR_2018_paper.html",
      },
    ]
  );
  assert.deepEqual(
    cvfIndexDays('<a href="CVPR2018.py?day=2018-06-19">Tue</a>'),
    ["https://openaccess.thecvf.com/CVPR2018?day=2018-06-19"]
  );
  const hash = "0001ca33ba34ce0351e4612b744b3936";
  assert.deepEqual(
    neuripsIndexEntries(
      `<a title="paper title" href="/paper_files/paper/2023/hash/${hash}-Abstract-Conference.html">Cross-Episodic Curriculum</a>`
    ),
    [
      {
        title: "Cross-Episodic Curriculum",
        page: `https://proceedings.neurips.cc/paper_files/paper/2023/hash/${hash}-Abstract-Conference.html`,
      },
    ]
  );

  // A DOI found by title: the guessed CVF page misses, the paper list finds it.
  const title = "Learning Something Useful";
  const page =
    "https://openaccess.thecvf.com/content/CVPR2021/html/Lee_Learning_Something_Useful_CVPR_2021_paper.html";
  const calls = [];
  const service = createCitationService({
    fetch: async (url) => {
      calls.push(url);
      if (url.startsWith("https://doi.org/"))
        return new Response(
          JSON.stringify({
            DOI: "10.1109/cvpr46437.2021.00001",
            title,
            author: [{ family: "Li" }],
          })
        );
      if (url.endsWith("CVPR2021?day=all"))
        return new Response(
          `<dt class="ptitle"><br><a href="/content/CVPR2021/html/Lee_Learning_Something_Useful_CVPR_2021_paper.html">${title}</a></dt>`
        );
      if (url === page)
        return new Response(
          `<div class="bibref pre-white-space">@InProceedings{Lee_2021_CVPR,<br>author = {Lee, Ann},<br>title = {${title}},<br>booktitle = {Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)},<br>year = {2021},<br>pages = {10-20}<br>}</div>`
        );
      return new Response("", { status: 404 });
    },
  });
  const result = await service.resolve("10.1109/cvpr46437.2021.00001");
  assert.equal(result.version, "CVF公式（DOIから照合）");
  assert.match(result.bibtex, /pages = \{10-20\}/);
  assert.equal(result.doi, undefined);
  assert.ok(calls.some((u) => u.includes("/Li_Learning_Something_Useful_")));
});

test("an arXiv paper with no venue is found in the JMLR volumes after it", async () => {
  const { arxivYear } = await import("../src/citations/citations.js");
  assert.equal(arxivYear("1802.10254"), 2018);
  assert.equal(arxivYear("math/0701001"), 2007);
  assert.equal(arxivYear("2301.08243v2"), null);

  const title = "Semi-Analytic Resampling in Lasso";
  const service = (author) => {
    const calls = [];
    return {
      calls,
      service: createCitationService({
        fetch: async (url) => {
          calls.push(url);
          if (url.startsWith("https://api.openalex.org/"))
            return new Response("{}", { status: 404 });
          if (url.startsWith("https://arxiv.org/abs/"))
            return new Response(
              `<meta name="citation_title" content="${title}"><meta name="citation_author" content="${author}">`
            );
          if (url.startsWith("https://api.crossref.org/"))
            return new Response(JSON.stringify({ message: { items: [] } }));
          if (url === "https://jmlr.org/papers/v20/")
            return new Response(
              `<dl><dt>${title}</dt><dd><a href="/papers/v20/18-109.html">abs</a> <a href="/papers/v20/18-109.bib">bib</a></dd></dl>`
            );
          if (/^https:\/\/jmlr\.org\/papers\/v\d+\/$/.test(url))
            return new Response("<dl></dl>");
          if (url === "https://jmlr.org/papers/v20/18-109.bib")
            return new Response(
              `@article{JMLR:v20:18-109, author = {Tomoyuki Obuchi and Yoshiyuki Kabashima}, title = {${title}}, journal = {Journal of Machine Learning Research}, year = {2019}, volume = {20}, number = {70}, pages = {1--33}}`
            );
          if (url.startsWith("https://doi.org/"))
            return new Response(
              JSON.stringify({ DOI: "10.48550/arXiv.1802.10254", title })
            );
          return new Response("", { status: 404 });
        },
      }),
    };
  };
  const found = service("Obuchi, Tomoyuki");
  const result = await found.service.resolve({
    type: "arxiv",
    value: "1802.10254",
  });
  assert.equal(result.version, "JMLR公式（arXiv版から照合）");
  assert.match(result.bibtex, /JMLR:v20:18-109/);
  // Only the volumes from the arXiv year to five years later are read.
  const volumes = found.calls
    .filter((u) => /^https:\/\/jmlr\.org\/papers\/v\d+\/$/.test(u))
    .map((u) => Number(/v(\d+)/.exec(u)[1]));
  assert.deepEqual(volumes, [19, 20, 21, 22, 23, 24]);

  // A different first author is not the same paper.
  const other = service("Someone, Else");
  const fallback = await other.service.resolve({
    type: "arxiv",
    value: "1802.10254",
  });
  assert.equal(fallback.version, "arXiv版");
});

test("PMLR PDFs kept on GitHub map to the PMLR paper page", () => {
  const id = venueIdentifier(
    "https://raw.githubusercontent.com/mlresearch/v235/main/assets/abe24a/abe24a.pdf"
  );
  assert.equal(id.site, "pmlr");
  assert.equal(id.value, "https://proceedings.mlr.press/v235/abe24a.html");
  // Supplementary files and other GitHub files are not papers.
  assert.equal(
    venueIdentifier(
      "https://raw.githubusercontent.com/mlresearch/v235/main/assets/abe24a/abe24a-supp.pdf"
    ),
    null
  );
  assert.equal(
    venueIdentifier(
      "https://raw.githubusercontent.com/someone/repo/main/paper.pdf"
    ),
    null
  );
});

test("JMLR volumes are read from letter-spaced headers and short titles from the first page", async () => {
  assert.equal(
    jmlrVolume(
      "J o u r n a l   o f   M a c h i n e   L e a r n i n g   R e s e a r c h   2 5   ( 2 0 2 4 )   1 - 3 5"
    ),
    25
  );
  const head =
    "Journal of Machine Learning Research 25 (2024) 1-77 Submitted 11/21 Kernel Thinning Raaz Dwivedi dwivedi@cornell.edu";
  const service = (bibAuthor) =>
    createCitationService({
      fetch: async (url) => {
        if (url === "https://jmlr.org/papers/v25/")
          return new Response(
            `<dl><dt>Kernel Thinning</dt><dd><a href="/papers/v25/21-1334.bib">bib</a></dd><dt>Another Paper on Kernels</dt><dd><a href="/papers/v25/22-1.bib">bib</a></dd></dl>`
          );
        if (url === "https://jmlr.org/papers/v25/21-1334.bib")
          return new Response(
            `@article{JMLR:v25:21-1334, author = {${bibAuthor}}, title = {Kernel Thinning}, journal = {Journal of Machine Learning Research}, year = {2024}, volume = {25}}`
          );
        return new Response("", { status: 404 });
      },
    });
  const id = {
    type: "jmlr",
    value: "25",
    volume: 25,
    titles: ["Raaz Dwivedi dwivedi@cornell.edu"],
    head,
  };
  const found = await service("Raaz Dwivedi and Lester Mackey").resolve(id);
  assert.equal(found.version, "JMLR公式");
  // The first author must also be on the first page.
  await assert.rejects(
    service("Someone Else").resolve(id),
    /JMLRの公式の書誌情報を取得できませんでした/
  );
});

test("a missing space after a colon in a PDF title is restored before searching", async () => {
  const id = await detectCitationIdentifier("", {
    getMetadata: async () => ({
      info: {
        Title:
          "No Task Left Behind:Isotropic Model Merging with Common and Task-Specific Subspaces",
      },
    }),
    getPage: async () => {
      throw new Error("no text");
    },
  });
  assert.equal(
    id.value,
    "No Task Left Behind: Isotropic Model Merging with Common and Task-Specific Subspaces"
  );
});

test("a Crossref title with an HTML entity still finds the NeurIPS paper", async () => {
  const hash = "ea3f85a33f9ba072058e3df233cf6cca";
  const service = createCitationService({
    fetch: async (url) => {
      if (url.startsWith("https://doi.org/"))
        return new Response(
          JSON.stringify({
            DOI: "10.52202/079017-4120",
            title: "SaulLM-54B &amp; SaulLM-141B: Scaling Up Domain Adaptation",
            "container-title":
              "Advances in Neural Information Processing Systems 37",
            issued: { "date-parts": [[2024]] },
          })
        );
      if (url === "https://proceedings.neurips.cc/paper_files/paper/2024")
        return new Response(
          `<a title="paper title" href="/paper_files/paper/2024/hash/${hash}-Abstract-Conference.html">SaulLM-54B &amp; SaulLM-141B: Scaling Up Domain Adaptation</a>`
        );
      if (url.endsWith(`${hash}-Bibtex-Conference.bib`))
        return new Response(
          "@inproceedings{NEURIPS2024_ea3f85a3, author = {Colombo, Pierre}, title = {SaulLM-54B \\& SaulLM-141B: Scaling Up Domain Adaptation}, booktitle = {Advances in Neural Information Processing Systems}, volume = {37}, year = {2024}}"
        );
      return new Response("", { status: 404 });
    },
  });
  const result = await service.resolve("10.52202/079017-4120");
  assert.equal(result.version, "NeurIPS公式（DOIから照合）");
});
