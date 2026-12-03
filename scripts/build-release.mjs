// Build the zip that is attached to a GitHub Release.
//
//   node scripts/build-release.mjs [--output DIR]
//
// Writes DIR/pdf-translate-viewer-vX.Y.Z.zip and DIR/SHA256SUMS.txt
// (DIR defaults to dist/release). The zip holds one folder,
// pdf-translate-viewer/, with the runtime files and a README.txt made from
// scripts/release/README.txt. Node.js is not needed to install the result.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FOLDER = "pdf-translate-viewer";
const ASSET_DIRS = ["icons", "lib", "fonts", "LICENSES"];
const ROOT_FILE = /^(?:[\w-]+\.(?:js|html|css)|manifest\.json)$/;

function walk(root, dir) {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = `${dir}/${entry.name}`;
      if (entry.name.startsWith(".")) return [];
      return entry.isDirectory() ? walk(root, path) : [path];
    }
  );
}

// The files the extension loads at run time: the scripts, pages and styles
// at the top level, the manifest, and the asset folders. Tests, scripts,
// reports and docs stay out.
export function releaseFiles(root = ROOT) {
  const top = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isFile() && ROOT_FILE.test(entry.name))
    .map((entry) => entry.name);
  return [...top, ...ASSET_DIRS.flatMap((dir) => walk(root, dir))].sort();
}

function build(output) {
  const { version } = JSON.parse(
    readFileSync(join(ROOT, "manifest.json"), "utf8")
  );
  const zipName = `${FOLDER}-v${version}.zip`;
  const stage = join(output, FOLDER);
  rmSync(stage, { recursive: true, force: true });
  rmSync(join(output, zipName), { force: true });

  for (const file of releaseFiles()) {
    mkdirSync(dirname(join(stage, file)), { recursive: true });
    copyFileSync(join(ROOT, file), join(stage, file));
  }
  const readme = readFileSync(
    join(ROOT, "scripts/release/README.txt"),
    "utf8"
  ).replaceAll("{{VERSION}}", version);
  writeFileSync(join(stage, "README.txt"), readme);

  execFileSync("zip", ["-qrX", zipName, FOLDER], { cwd: output });
  const sha = createHash("sha256")
    .update(readFileSync(join(output, zipName)))
    .digest("hex");
  writeFileSync(join(output, "SHA256SUMS.txt"), `${sha}  ${zipName}\n`);
  rmSync(stage, { recursive: true, force: true });
  return { zip: join(output, zipName), sha, count: releaseFiles().length + 1 };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const output = resolve(
    args.includes("--output")
      ? args[args.indexOf("--output") + 1]
      : join(ROOT, "dist/release")
  );
  if (!existsSync(output)) mkdirSync(output, { recursive: true });
  const { zip, sha, count } = build(output);
  console.log(`${zip}\n${count} files\nsha256 ${sha}`);
}
