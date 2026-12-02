# 引用（BibTeX）の正確さの評価

標本: 100本（乱数の種 20261203）。正解は各会議の公式BibTeX（PLOSはCrossrefの登録情報）。
「全体の正解」は、題名・著者全員（順番も）・年・会議名がすべて正解と一致したもの。見つからなかった・失敗したものは不正解として数える。

## 場面A: 会議のPDFのURL（100件）

| 項目 | 正解率 |
|---|---|
| **全体の正解** | **100% (100/100)** |
| 引用が見つかった | 100% (100/100) |
| 題名 | 100% (100/100) |
| 第一著者 | 100% (100/100) |
| 著者全員（順番も） | 100% (100/100) |
| 年 | 100% (100/100) |
| 会議名・雑誌名 | 100% (100/100) |
| エントリーの種類 | 100% (100/100) |
| ページ（正解にあるもの） | 100% (86/86) |
| 巻（正解にあるもの） | 100% (64/64) |
| DOI（正解にあるもの） | 100% (38/38) |
| 題名の警告が出た | 1% (1/100) |

引用した版: 公式 84、同じ会議の別の登録 16、arXiv版 0、OpenAlexから作成 0、別の会議・雑誌 0、見つからない 0

## 場面B: arXivのPDFのURL（70件）

| 項目 | 正解率 |
|---|---|
| **全体の正解** | **84% (59/70)** |
| 引用が見つかった | 100% (70/70) |
| 題名 | 100% (70/70) |
| 第一著者 | 100% (70/70) |
| 著者全員（順番も） | 97% (68/70) |
| 年 | 89% (62/70) |
| 会議名・雑誌名 | 86% (60/70) |
| エントリーの種類 | 86% (60/70) |
| ページ（正解にあるもの） | 75% (42/56) |
| 巻（正解にあるもの） | 70% (28/40) |
| DOI（正解にあるもの） | 100% (17/17) |
| 題名の警告が出た | 1% (1/70) |

引用した版: 公式 36、同じ会議の別の登録 25、arXiv版 9、OpenAlexから作成 0、別の会議・雑誌 0、見つからない 0

## 場面C: URLなしの手元のPDF（100件）

| 項目 | 正解率 |
|---|---|
| **全体の正解** | **95% (95/100)** |
| 引用が見つかった | 98% (98/100) |
| 題名 | 98% (98/100) |
| 第一著者 | 98% (98/100) |
| 著者全員（順番も） | 97% (97/100) |
| 年 | 97% (97/100) |
| 会議名・雑誌名 | 96% (96/100) |
| エントリーの種類 | 97% (97/100) |
| ページ（正解にあるもの） | 89% (75/84) |
| 巻（正解にあるもの） | 89% (55/62) |
| DOI（正解にあるもの） | 100% (37/37) |
| 題名の警告が出た | 0% (0/98) |

引用した版: 公式 40、同じ会議の別の登録 56、arXiv版 1、OpenAlexから作成 0、別の会議・雑誌 1、見つからない 2

## 会議ごとの全体の正解率

| 会議 | 場面A | 場面B | 場面C |
|---|---|---|---|
| NeurIPS | 100% (18/18) | 93% (14/15) | 83% (15/18) |
| ICML | 100% (15/15) | 100% (14/14) | 93% (14/15) |
| CVPR | 100% (12/12) | 91% (10/11) | 92% (11/12) |
| ICCV | 100% (8/8) | 83% (5/6) | 100% (8/8) |
| ACL | 100% (16/16) | 100% (13/13) | 100% (16/16) |
| JMLR | 100% (15/15) | 20% (2/10) | 100% (15/15) |
| PLOS | 100% (16/16) | 100% (1/1) | 100% (16/16) |

## 正解と一致しなかったもの

- NeurIPS 2019 #4・場面B: [arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #4・場面C: [題名から照合・arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #6・場面C: [題名から照合・DOI登録情報] 違い: year, venue, volume／会議名「2020 Information Theory and Applications Workshop (ITA)」（正解「Advances in Neural Information Processing Systems」）／年 2020（正解 2019）
- NeurIPS 2023 #3・場面C: 見つからない（書誌情報サービスから応答を得られませんでした。しばらくして再試行してください）
- ICML 2021 (PMLR v139) #5・場面C: 見つからない（題名に一致する論文を特定できませんでした。DOIまたはarXiv IDを入力してください）
- CVPR 2018 (CVF) #1・場面B: [出版版（Crossref）] 違い: authorsAll／著者 6人（正解 6人）
- CVPR 2018 (CVF) #1・場面C: [題名から照合・DOI登録情報] 違い: authorsAll／著者 6人（正解 6人）
- ICCV 2019 (CVF) #1・場面B: [arXiv版] 違い: venue, type／会議名「」（正解「Proceedings of the IEEE/CVF International Conference on Computer Vision (ICCV)」）
- JMLR v15 #1・場面B: [PMLR公式（arXiv版から照合）] 違い: year, venue, type, pages, volume／会議名「Proceedings of the 24th Annual Conference on Learning Theory」（正解「Journal of Machine Learning Research」）／年 2011（正解 2014）
- JMLR v20 #1・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2017（正解 2019）
- JMLR v20 #2・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2019）
- JMLR v20 #4・場面B: [arXiv版] 違い: authorsAll, year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2019）／著者 3人（正解 3人）
- JMLR v23 #1・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2020（正解 2022）
- JMLR v23 #2・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2019（正解 2022）
- JMLR v23 #3・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2021（正解 2022）
- JMLR v23 #5・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2021（正解 2022）
