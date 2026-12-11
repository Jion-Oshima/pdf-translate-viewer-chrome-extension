# 翻訳エンジンの比較

Gemini 3.5 Flash-Lite、ブラウザ内蔵AI（Chrome Translator API）、PLaMo 3 Translate 0.8B・2Bを、同じ段落で比べる。
測定のページとスクリプトは [scripts/evaluation/translation-bench/](../scripts/evaluation/translation-bench/) にある。

## 事前に決めたこと（2026-12-11 21:23 JST、測定の前に記録）

### 対象

- arXivの論文3本の先頭5ページ。段落は、拡張機能と同じ処理（`extractBlocks`、`loadTranslationBlocks`、`keepTargetLanguage`）で取り出す。
  - 2006.11239v2（Denoising Diffusion Probabilistic Models）: 数式が多い。69段落
  - 1810.04805v2（BERT）: 2段組、表を含む。90段落
  - 1803.09010v8（Datasheets for Datasets）: 文章が中心。40段落
- 最初に選んだLLaMA（2302.13971v1）は、段落が行ごとの切れ端（5ページで267個）に分かれたため、BERTに差し替えた（訳を見る前）。
- 英語→日本語。保存済みの訳は使わない。Geminiのモデルは`gemini-3.5-flash-lite`、設定は拡張機能の既定のまま。
- 測定機: MacBook Pro（M5）、電源につなぎ、他のアプリは閉じる。

### 順番

1. 1回目: 内蔵AI → Gemini → PLaMo 0.8B → PLaMo 2B。それぞれ3本を続けて訳す。
2. 2回目: DDPMだけを、同じ順で訳す（速さのばらつきを見るため）。
3. エンジンを替える前に30秒待ち、何もしていないときの電力を測る。

### 指標

| 指標 | 測り方 |
|---|---|
| 速さ | 1ページあたりの秒数（論文ごとの合計時間÷ページ数の、3本の平均）。PLaMoはモデルの読み込みを含めた値と除いた値の両方を出す。 |
| 訳の質 | 4つとも訳文を返した段落（数式を含む段落を除く）について、比べる4つに入っていないモデル（Claude Sonnet）が、どの訳かを伏せ、順番を入れ替えて、正確さと自然さを1〜5で採点する。質は2つの平均。採点の妥当性は、ユーザーが30段落を同じ方法で採点して確かめる。 |
| 用語の一貫性 | 下の用語が、論文の中で同じ訳になっている割合（最も多い訳の出現数÷出現数）。訳語の取り出しはClaude Sonnetが行う。 |
| 失敗 | 訳文が返らなかった段落の割合。PLaMoが数式を含むため原文のまま残した段落は、別に数える。 |
| 数字・引用番号 | 原文の数字と`[12]`のような引用番号のうち、訳文にも残っているものの割合。 |
| 電力 | `powermetrics`（CPU・GPU・ANE）の値から直前の待機時の平均を引き、1ページあたりの電力量（J）にする。 |
| 外部への送信 | 翻訳中の通信を記録する。 |
| 費用 | Geminiが返すトークン数と、設定画面の料金（入力$0.30・出力$2.50／100万トークン）から、1ページあたりの金額を出す。 |

用語（原文で、数式を含まない3段落以上に出るもの）:

- DDPM: diffusion model, variational bound, sample quality, log likelihood, autoregressive, score matching, sampling
- BERT: pre-training, fine-tuning, masked language model, feature-based, downstream task, bidirectional, Transformer, self-attention, token, unlabeled text, left-to-right, question answering, encoder
- Datasheets: datasheet, dataset, dataset creators, machine learning, transparency, bias, practitioners, documentation, workflow, societal

### 設定画面の記号の基準

| 項目 | ◎ | ○ | △ | × |
|---|---|---|---|---|
| 訳の質（5点満点） | 4.5以上 | 4.0以上 | 3.0以上 | 3.0未満 |
| 速さ（1ページあたり、読み込みを除く） | 10秒未満 | 30秒未満 | 90秒未満 | 90秒以上 |
| 手元の負荷（1ページあたり） | 10J未満 | 100J未満 | 1000J未満 | 1000J以上 |
| 本文を外に送らない | 送らない | － | － | 送る |
| 準備の手軽さ | 何もしない | 1GB未満のダウンロード | APIキーの取得、または1GB以上のダウンロード | － |

### PLaMoの実行設定（2026-12-11 21:27 JSTに追記、測定の前）

配布している設定は、CPUの4スレッドでGPUを使わない。比較の前に、スレッド数（2・4・6・8・10）とWebGPUの使用を、比較に使わない段落（DDPMの6〜8ページ、数式を含まない80文字以上の8段落）で測る。最後にもう一度4スレッドを測り、ずれを確かめる。
既定を変えるのは、訳文が崩れずに速くなる設定があったときだけ。変えた場合は、比較を新しい既定で測り、元の設定の速さも併記する。
