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
| **全体の正解** | **87% (61/70)** |
| 引用が見つかった | 100% (70/70) |
| 題名 | 100% (70/70) |
| 第一著者 | 100% (70/70) |
| 著者全員（順番も） | 99% (69/70) |
| 年 | 89% (62/70) |
| 会議名・雑誌名 | 87% (61/70) |
| エントリーの種類 | 87% (61/70) |
| ページ（正解にあるもの） | 86% (48/56) |
| 巻（正解にあるもの） | 78% (31/40) |
| DOI（正解にあるもの） | 100% (17/17) |
| 題名の警告が出た | 1% (1/70) |

引用した版: 公式 56、同じ会議の別の登録 6、arXiv版 8、OpenAlexから作成 0、別の会議・雑誌 0、見つからない 0

## 場面C: URLなしの手元のPDF（100件）

| 項目 | 正解率 |
|---|---|
| **全体の正解** | **97% (97/100)** |
| 引用が見つかった | 99% (99/100) |
| 題名 | 99% (99/100) |
| 第一著者 | 99% (99/100) |
| 著者全員（順番も） | 99% (99/100) |
| 年 | 98% (98/100) |
| 会議名・雑誌名 | 97% (97/100) |
| エントリーの種類 | 98% (98/100) |
| ページ（正解にあるもの） | 100% (85/85) |
| 巻（正解にあるもの） | 97% (61/63) |
| DOI（正解にあるもの） | 100% (38/38) |
| 題名の警告が出た | 0% (0/99) |

引用した版: 公式 66、同じ会議の別の登録 31、arXiv版 1、OpenAlexから作成 0、別の会議・雑誌 1、見つからない 1

## 会議ごとの全体の正解率

| 会議 | 場面A | 場面B | 場面C |
|---|---|---|---|
| ICML | 100% (15/15) | 100% (14/14) | 93% (14/15) |
| ACL | 100% (16/16) | 100% (13/13) | 100% (16/16) |
| JMLR | 100% (15/15) | 20% (2/10) | 100% (15/15) |
| PLOS | 100% (16/16) | 100% (1/1) | 100% (16/16) |
| NeurIPS | 100% (18/18) | 93% (14/15) | 89% (16/18) |
| CVPR | 100% (12/12) | 100% (11/11) | 100% (12/12) |
| ICCV | 100% (8/8) | 100% (6/6) | 100% (8/8) |

## 正解と一致しなかったもの

- ICML 2021 (PMLR v139) #5・場面C: 見つからない（題名に一致する論文を特定できませんでした。DOIまたはarXiv IDを入力してください）
- JMLR v15 #1・場面B: [PMLR公式（arXiv版から照合）] 違い: year, venue, type, pages, volume／会議名「Proceedings of the 24th Annual Conference on Learning Theory」（正解「Journal of Machine Learning Research」）／年 2011（正解 2014）
- JMLR v20 #1・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2017（正解 2019）
- JMLR v20 #2・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2019）
- JMLR v20 #4・場面B: [arXiv版] 違い: authorsAll, year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2019）／著者 3人（正解 3人）
- JMLR v23 #1・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2020（正解 2022）
- JMLR v23 #2・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2019（正解 2022）
- JMLR v23 #3・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2021（正解 2022）
- JMLR v23 #5・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2021（正解 2022）
- NeurIPS 2019 #4・場面B: [arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #4・場面C: [題名から照合・arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #6・場面C: [題名から照合・DOI登録情報] 違い: year, venue, volume／会議名「2020 Information Theory and Applications Workshop (ITA)」（正解「Advances in Neural Information Processing Systems」）／年 2020（正解 2019）
