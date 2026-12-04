// Build the zip that is attached to a GitHub Release.
//
//   node scripts/build-release.mjs [--output DIR]
//
// Writes DIR/pdf-translate-viewer-vX.Y.Z.zip and DIR/SHA256SUMS.txt
// (DIR defaults to dist/release). The zip holds one folder,
// pdf-translate-viewer/, with everything in src/, the LICENSES folder and a
// README.txt made from scripts/release/README.txt. Node.js is not needed to
// install the result.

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

function walk(root, dir) {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = `${dir}/${entry.name}`;
      if (entry.name.startsWith(".")) return [];
      return entry.isDirectory() ? walk(root, path) : [path];
    }
  );
}

// The files in the zip, as [path in the zip, path in the repository]: the
// whole extension folder (src/) and the third-party licenses.
export function releaseFiles(root = ROOT) {
  return [
    ...walk(join(root, "src"), ".").map((p) => [
      p.slice(2),
      `src/${p.slice(2)}`,
    ]),
    ...walk(root, "LICENSES").map((p) => [p, p]),
  ].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

function build(output) {
  const { version } = JSON.parse(
    readFileSync(join(ROOT, "src/manifest.json"), "utf8")
  );
  const zipName = `${FOLDER}-v${version}.zip`;
  const stage = join(output, FOLDER);
  rmSync(stage, { recursive: true, force: true });
  rmSync(join(output, zipName), { force: true });

  const files = releaseFiles();
  for (const [file, source] of files) {
    mkdirSync(dirname(join(stage, file)), { recursive: true });
    copyFileSync(join(ROOT, source), join(stage, file));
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
  return { zip: join(output, zipName), sha, count: files.length + 1 };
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
