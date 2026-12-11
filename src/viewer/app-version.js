const RELEASES =
  "https://github.com/MurakawaTakuya/pdf-translate-viewer-chrome-extension/releases/tag/";

// 読み込んでいる拡張機能の版数。manifest.jsonの版数とReleaseのタグは同じ。
export function showVersion(link, runtime = globalThis.chrome?.runtime) {
  const version = runtime?.getManifest?.()?.version;
  if (!link) return;
  link.hidden = !version;
  link.textContent = version
    ? `v${runtime.getManifest().version_name || version}`
    : "";
  if (version) link.href = RELEASES + "v" + version;
}
