# PLaMo版のGitHub共有・PR準備メモ

この文書は公開準備をする人向けです。利用者向けの説明は隣の `NOTION-PAGE.md` を使ってください。

## 現在の状態

- 元リポジトリ：<https://github.com/MurakawaTakuya/pdf-translate-viewer-chrome-extension>
- 元の原版：<https://github.com/kobayashi-31/pdf-translate-viewer-chrome-extension>
- 改修版のfork：<https://github.com/Jion-Oshima/pdf-translate-viewer-chrome-extension>
- 今回の改修元：提供された配布用 `pdf-translate-viewer-v0.9.0.zip`
- 今回の動作確認済み配布物：`pdf-translate-viewer-v0.10.0-plamo-browser.zip`
- 2026-12-11：fork作成・clone・`feat/plamo-browser` への移植を完了。`npm run check` は462件すべて合格。
- この作業ではGitHubへのpush、Release公開、PR送信は行っていない。

「元のプロジェクトへPRを送る」目的なら、別の履歴の新規リポジトリへZIPを置くより、元リポジトリをJion-Oshimaへforkし、その変更ブランチからPRを作る構成が分かりやすい。

## 1. 元リポジトリをforkする

GitHub上で元リポジトリのFork操作を行い、Ownerに `Jion-Oshima` を選ぶ。

元と同じ名前にする場合、作成予定のリポジトリ名は次のとおり。

```text
Jion-Oshima/pdf-translate-viewer-chrome-extension
```

このforkは作成済み。Notion原稿のリポジトリリンクも設定済み。

## 2. 改修を元のリポジトリ構成へ移す

元リポジトリの既定ブランチは `main`。READMEでは、開発時にChromeへ読み込むフォルダは `src/` と案内されている。

今回のZIPは、配布用の平坦なフォルダ構成で作っている。そのため、ZIP全体をリポジトリ直下へ上書きせず、次のように対応させる。

| 今回の配布物 | forkへ移す先・扱い |
| --- | --- |
| `manifest.json`、`viewer.html`、`viewer/`、`translation/` | 元リポジトリの `src/` 配下で該当ファイルに差分を反映 |
| `lib/wllama/`、`lib/hashes/` | `src/lib/` へ追加。既存のバンドル方針も確認 |
| 新しい依存ライブラリのライセンス | 元の `LICENSES/` 等の既存配置・梱包処理に合わせて追加 |
| `tests/browser.test.js`、`tests/browser-settings.test.js` | 元のテスト構成へ移し、import先を `src/` に合わせる |
| 配布物の `package.json` | 元リポジトリ直下の `package.json` へ上書きしない。元のビルド・テスト・CIを維持して統合 |
| `README-BROWSER.txt`、今回のNotion原稿 | READMEのPLaMo節や `docs/` の導入ガイドとして整理 |
| ZIPファイル | ソースツリーに入れるのではなく、配布時はGitHub Releaseの添付ファイルにする |

移植済み。`AGENTS.md` を確認し、元の開発ツールとテストを維持したうえで、追加テストのimport先・設定画面のテスト・バージョンを調整した。

特に注意する点：

- 派生配布物の追加テスト19件を移植し、元のテストと合わせて462件すべて合格。
- WebAssembly用CSP、COOP/COEP、`unlimitedStorage`を追加している。元のPDF表示、Gemini、ほかの拡張との併用への影響を、元のテストと実ブラウザで確認する。
- 今回は自動翻訳エンジンの初期値をPLaMoにしている。元プロジェクトへ取り込むPRでは、元のブラウザ内蔵翻訳を既定のままにしてPLaMoを選択式にするか、メンテナーと方針を合わせる。
- `0.10.0-plamo-browser` は今回の派生版の識別子。上流の正式な次期バージョンとして決定した番号ではない。
- OSごとの実行ファイル、ローカルのテスト用Chromeプロファイル、モデル重み、APIキー、個人のPDFをソースへ含めない。

## 3. 変更ブランチを用意する

ブランチ名の例：

```text
feat/plamo-browser
```

最新の元リポジトリを基点にし、PLaMo対応の変更だけを反映する。ローカルサーバー版を作った途中経過や、無関係な作業ファイルをPRへ混ぜない。

forkへpushしたら、GitHubの比較画面で次を選ぶ。

| 項目 | 値 |
| --- | --- |
| base repository | `MurakawaTakuya/pdf-translate-viewer-chrome-extension` |
| base branch | `main` |
| head repository | `Jion-Oshima/pdf-translate-viewer-chrome-extension`（同名でforkした場合） |
| compare branch | `feat/plamo-browser` |

PRを作る操作は、元リポジトリのメンテナーへ変更を提案する操作になる。差分と検証結果を確認してから送る。

## 4. 利用者に配るZIPをReleaseへ置く

元のビルド・梱包手順へ変更を統合したうえで配布ZIPを作り、fork側のReleaseへ添付する。

今回の試作配布物を共有する場合のファイル名：

```text
pdf-translate-viewer-v0.10.0-plamo-browser.zip
```

同名でforkした場合のReleasesの予定先は、次のURLになる。

```text
https://github.com/Jion-Oshima/pdf-translate-viewer-chrome-extension/releases
```

上記はまだ公開を確認していない予定URL。Releaseと添付ファイルを作成した後に、ダウンロードできることを確認する。利用者向けページでは、村川さん版のReleaseと区別できるよう「ブラウザ内PLaMo版」と書く。

モデル重みはReleaseのZIPへ同梱しない。各利用者が拡張の設定画面からPFN公式配布元より取得する。

## 5. Notionページを公開する前の差し替え

`NOTION-PAGE.md` の冒頭メモを削除し、公開後に配布URLを置き換える。リポジトリURLは設定済み。

| 原稿内の印 | 差し替える内容 |
| --- | --- |
| `【PLaMo版の配布URL】` | 実際に公開したPLaMo版のRelease、または配布用ZIPのURL |
| `【Jion-Oshima版リポジトリURL】` | 作成したfork／改修版のリポジトリURL |

本文の `images/` にある2枚は今回の実機確認画面。旧Notionページの「2種類の翻訳」「1分で導入」「Safari対応」や、Chrome内蔵翻訳とGeminiの訳くらべ画像は、今回のPLaMoの説明として流用していない。

この原稿は元ページを土台に、導入手順を①ZIP取得→②Chrome登録→③モデル準備→④PDF翻訳の順へ整理したもの。Notionのステータス・タグ・作成日・いいね数・旧ページ内リンクは本文へ引き継いでいない。

## PRのタイトル案

```text
feat: add in-browser PLaMo 0.8B/2B translation alongside Gemini
```

## PR本文の下書き

以下はPR作成時に使う下書き。公開済みReleaseがある場合は配布先も追記する。

---

ブラウザ内蔵翻訳とGeminiに加え、PLaMo 3 Translate 0.8B／2Bをブラウザ内で実行する翻訳エンジンを追加します。利用者は初回に設定画面でモデルを取得すれば、別サーバーやOS固有の起動スクリプトを用意せずPDFを翻訳できます。

- wllamaによるWebAssembly CPU推論を追加。実行用JS／WASMは拡張に同梱します。
- 0.8B／2Bの選択、PFN公式GGUFの初回取得、SHA256検証、ブラウザ内保存・再利用を追加します。
- PDFの対訳表示・段落単位の進捗・中断・失敗箇所の再試行に接続します。
- モデルごとに翻訳キャッシュを分け、Geminiとブラウザ内蔵翻訳の経路を維持します。
- モデルの保存に`unlimitedStorage`、WASM実行にCSPとCOOP/COEPの設定を追加します。
- 初回準備を含む導入ガイドと依存ライブラリのライセンス表記を追加します。

試作配布物では、WindowsのChrome for Testing 160で、両モデルの取得・PDF翻訳・切り替え・保存データの再利用を確認しました。追加した自動テスト19件も合格しています。確認に使用したPDFは1ページ・見出し1つ・本文3段落です。

macOS／Linuxの実機確認、長い論文での性能評価、Gemini実APIの回帰確認は未実施です。数式を含む段落を原文で保持する現在のPLaMo経路の制約も、利用ガイドに記載しています。

元リポジトリへの移植後は `npm run check`（lint・整形・自動テスト462件）が合格。Chromeでの追加確認は [検証記録](../../reports/plamo-browser-verification.md) を参照。

---
