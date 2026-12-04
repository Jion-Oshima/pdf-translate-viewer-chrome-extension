import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import test from "node:test";

import { releaseFiles } from "../scripts/build-release.mjs";

// Paths inside the zip; each is read from src/ (or LICENSES/) in the repository.
const entries = releaseFiles();
const files = entries.map(([file]) => file);
const listed = new Set(files);
const source = new Map(entries);

// Local paths a runtime file refers to: imports, <script>/<link>/<img>,
// files fetched by path, and the paths in the manifest.
function references(file) {
  const text = readFileSync(source.get(file), "utf8");
  const found = [];
  if (file === "manifest.json") {
    for (const [, path] of text.matchAll(/"([\w./-]+\.(?:js|html|png))"/g)) {
      found.push(path);
    }
    return found;
  }
  const patterns = file.endsWith(".html")
    ? [/(?:src|href)="([^":#]+)"/g]
    : [
        /\bfrom\s+"(\.{1,2}\/[^"]+)"/g,
        /\bimport\s+"(\.{1,2}\/[^"]+)"/g,
        /\bimport\(\s*"(\.{1,2}\/[^"]+)"\s*\)/g,
        /new URL\(\s*"(\.{1,2}\/[^"]+)"/g,
      ];
  for (const pattern of patterns) {
    for (const [, path] of text.matchAll(pattern)) {
      found.push(posix.normalize(posix.join(posix.dirname(file), path)));
    }
  }
  // Paths that the page resolves against its own URL (viewer.html and
  // popup.html sit at the top), such as fetch("fonts/...") and getURL().
  if (!file.endsWith(".html"))
    for (const pattern of [
      /"((?:fonts|lib|icons)\/[^"]+)"/g,
      /getURL\("([^"]+)"\)/g,
    ])
      for (const [, path] of text.matchAll(pattern)) found.push(path);
  return found;
}

test("the release zip holds every file the extension refers to", () => {
  const missing = [];
  for (const file of files.filter((name) => /\.(?:js|html|json)$/.test(name))) {
    if (file.startsWith("lib/")) continue;
    for (const path of references(file)) {
      if (!listed.has(path)) missing.push(`${file} -> ${path}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("the release zip leaves out development files", () => {
  assert.ok(listed.has("manifest.json"));
  assert.ok(listed.has("viewer.html"));
  assert.ok(listed.has("lib/pdf.worker.min.mjs"));
  assert.ok(listed.has("fonts/BIZUDPMincho-Regular.ttf"));
  const development = files.filter((name) =>
    /^(?:tests|scripts|reports|docs|node_modules)\/|^eslint\.config|^package/.test(
      name
    )
  );
  assert.deepEqual(development, []);
  for (const [file, path] of entries) assert.ok(existsSync(path), file);
});

test("the README in the zip takes the version from the manifest", () => {
  const readme = readFileSync("scripts/release/README.txt", "utf8");
  assert.match(readme.split("\n")[0], /\{\{VERSION\}\}/);
});
