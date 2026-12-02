#!/bin/bash
# Build the Safari Web Extension app for local use on macOS.
# Requires Xcode. The app is ad-hoc signed, so Safari must allow unsigned
# extensions (Settings > Developer > "Allow unsigned extensions").
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
out="$root/dist/safari"
name=PDFTranslateViewer
bundle_id=${SAFARI_BUNDLE_ID:-io.github.murakawatakuya.PDFTranslateViewer}

rm -rf "$out"
mkdir -p "$out/extension"

# Copy only the files the extension loads at runtime.
cd "$root"
git ls-files -z |
  grep -zvE '^(tests|scripts|docs|reports|\.github)/|^\.|^package(-lock)?\.json$|^eslint\.config\.mjs$|^README\.md$' |
  xargs -0 -I{} rsync -R "{}" "$out/extension/"

xcrun safari-web-extension-converter "$out/extension" \
  --project-location "$out" \
  --app-name "$name" \
  --bundle-identifier "$bundle_id" \
  --macos-only --swift --copy-resources --no-open --no-prompt --force

xcodebuild \
  -project "$out/$name/$name.xcodeproj" \
  -scheme "$name" \
  -configuration Release \
  -derivedDataPath "$out/build" \
  CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= \
  build >"$out/xcodebuild.log" 2>&1 || {
  tail -n 40 "$out/xcodebuild.log"
  exit 1
}

app="$out/build/Build/Products/Release/$name.app"
echo "Built: $app"
echo "Open the app once, then enable the extension in Safari > Settings > Extensions."
