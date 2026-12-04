import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const json = async (name) =>
  JSON.parse(await readFile(new URL(`../${name}`, import.meta.url), "utf8"));

// The settings dialog shows the manifest version and links to the release
// with the same tag, so every file that carries the version must agree.
test("manifest, package and lockfile carry the same version", async () => {
  const manifest = await json("src/manifest.json");
  const pkg = await json("package.json");
  const lock = await json("package-lock.json");
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.version, manifest.version);
  assert.equal(lock.version, manifest.version);
  assert.equal(lock.packages[""].version, manifest.version);
});
