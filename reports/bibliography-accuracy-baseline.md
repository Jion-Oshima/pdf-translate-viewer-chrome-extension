> 改善前の記録（2026-12-02 17:41 JST、コミット `846ea89` の拡張機能で実行）。

# 引用（BibTeX）の正確さの評価

標本: 100本（乱数の種 20261202）。正解は各会議の公式BibTeX（PLOSはCrossrefの登録情報）。
「全体の正解」は、題名・著者全員（順番も）・年・会議名がすべて正解と一致したもの。見つからなかった・失敗したものは不正解として数える。

## 場面A: 会議のPDFのURL（100件）

| 項目 | 正解率 |
|---|---|
| **全体の正解** | **87% (87/100)** |
| 引用が見つかった | 98% (98/100) |
| 題名 | 98% (98/100) |
| 第一著者 | 98% (98/100) |
| 著者全員（順番も） | 98% (98/100) |
| 年 | 90% (90/100) |
| 会議名・雑誌名 | 87% (87/100) |
| エントリーの種類 | 90% (90/100) |
| ページ（正解にあるもの） | 87% (73/84) |
| 巻（正解にあるもの） | 84% (52/62) |
| DOI（正解にあるもの） | 100% (38/38) |
| 題名の警告が出た | 0% (0/98) |

引用した版: 公式 69、同じ会議の別の登録 16、arXiv版 9、OpenAlexから作成 4、別の会議・雑誌 0、見つからない 2

## 場面B: arXivのPDFのURL（68件）

| 項目 | 正解率 |
|---|---|
| **全体の正解** | **46% (31/68)** |
| 引用が見つかった | 100% (68/68) |
| 題名 | 100% (68/68) |
| 第一著者 | 100% (68/68) |
| 著者全員（順番も） | 94% (64/68) |
| 年 | 82% (56/68) |
| 会議名・雑誌名 | 47% (32/68) |
| エントリーの種類 | 53% (36/68) |
| ページ（正解にあるもの） | 36% (20/55) |
| 巻（正解にあるもの） | 3% (1/40) |
| DOI（正解にあるもの） | 100% (15/15) |
| 題名の警告が出た | 0% (0/68) |

引用した版: 公式 0、同じ会議の別の登録 32、arXiv版 36、OpenAlexから作成 0、別の会議・雑誌 0、見つからない 0

## 場面C: URLなしの手元のPDF（100件）

| 項目 | 正解率 |
|---|---|
| **全体の正解** | **59% (59/100)** |
| 引用が見つかった | 97% (97/100) |
| 題名 | 97% (97/100) |
| 第一著者 | 96% (96/100) |
| 著者全員（順番も） | 92% (92/100) |
| 年 | 86% (86/100) |
| 会議名・雑誌名 | 61% (61/100) |
| エントリーの種類 | 64% (64/100) |
| ページ（正解にあるもの） | 57% (47/83) |
| 巻（正解にあるもの） | 31% (19/61) |
| DOI（正解にあるもの） | 100% (38/38) |
| 題名の警告が出た | 0% (0/97) |

引用した版: 公式 0、同じ会議の別の登録 58、arXiv版 34、OpenAlexから作成 5、別の会議・雑誌 0、見つからない 3

## 会議ごとの全体の正解率

| 会議 | 場面A | 場面B | 場面C |
|---|---|---|---|
| NeurIPS | 100% (18/18) | 20% (3/15) | 28% (5/18) |
| ICML | 100% (15/15) | 0% (0/14) | 7% (1/15) |
| CVPR | 100% (12/12) | 91% (10/11) | 92% (11/12) |
| ICCV | 100% (8/8) | 100% (6/6) | 100% (8/8) |
| ACL | 100% (16/16) | 100% (11/11) | 100% (16/16) |
| JMLR | 13% (2/15) | 0% (0/10) | 13% (2/15) |
| PLOS | 100% (16/16) | 100% (1/1) | 100% (16/16) |

## 正解と一致しなかったもの

- NeurIPS 2019 #1・場面B: [arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #1・場面C: [題名から照合・arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #2・場面B: [arXiv版] 違い: authorsAll, venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）／著者 4人（正解 4人）
- NeurIPS 2019 #2・場面C: [題名から照合・arXiv版] 違い: authorsAll, venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）／著者 4人（正解 4人）
- NeurIPS 2019 #3・場面B: [arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #3・場面C: [題名から照合・arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #4・場面B: [arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #4・場面C: [題名から照合・arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #5・場面B: [arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #5・場面C: [題名から照合・arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #6・場面B: [arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2019 #6・場面C: [題名から照合・arXiv版] 違い: venue, type, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #1・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #1・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #2・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #2・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #3・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #3・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #4・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #4・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #5・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #5・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #6・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2021 #6・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Advances in Neural Information Processing Systems」）
- NeurIPS 2023 #6・場面C: [題名から照合・DOI登録情報] 違い: firstAuthor, authorsAll, volume／著者 4人（正解 4人）
- ICML 2019 (PMLR v97) #1・場面B: [arXiv版] 違い: authorsAll, year, venue, type, pages, volume／会議名「」（正解「Proceedings of the 36th International Conference on Machine Learning」）／年 2018（正解 2019）／著者 3人（正解 3人）
- ICML 2019 (PMLR v97) #1・場面C: [題名から照合・arXiv版] 違い: authorsAll, year, venue, type, pages, volume／会議名「」（正解「Proceedings of the 36th International Conference on Machine Learning」）／年 2018（正解 2019）／著者 3人（正解 3人）
- ICML 2019 (PMLR v97) #2・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 36th International Conference on Machine Learning」）
- ICML 2019 (PMLR v97) #2・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 36th International Conference on Machine Learning」）
- ICML 2019 (PMLR v97) #3・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Proceedings of the 36th International Conference on Machine Learning」）／年 2018（正解 2019）
- ICML 2019 (PMLR v97) #3・場面C: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Proceedings of the 36th International Conference on Machine Learning」）／年 2018（正解 2019）
- ICML 2019 (PMLR v97) #4・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 36th International Conference on Machine Learning」）
- ICML 2019 (PMLR v97) #4・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 36th International Conference on Machine Learning」）
- ICML 2019 (PMLR v97) #5・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 36th International Conference on Machine Learning」）
- ICML 2019 (PMLR v97) #5・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 36th International Conference on Machine Learning」）
- ICML 2021 (PMLR v139) #1・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 38th International Conference on Machine Learning」）
- ICML 2021 (PMLR v139) #1・場面C: 見つからない（題名に一致する論文を特定できませんでした。DOIまたはarXiv IDを入力してください）
- ICML 2021 (PMLR v139) #2・場面B: [arXiv版] 違い: authorsAll, venue, type, pages, volume／会議名「」（正解「Proceedings of the 38th International Conference on Machine Learning」）／著者 8人（正解 8人）
- ICML 2021 (PMLR v139) #2・場面C: [題名から照合・arXiv版] 違い: authorsAll, venue, type, pages, volume／会議名「」（正解「Proceedings of the 38th International Conference on Machine Learning」）／著者 8人（正解 8人）
- ICML 2021 (PMLR v139) #3・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 38th International Conference on Machine Learning」）
- ICML 2021 (PMLR v139) #3・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 38th International Conference on Machine Learning」）
- ICML 2021 (PMLR v139) #4・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 38th International Conference on Machine Learning」）
- ICML 2021 (PMLR v139) #4・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 38th International Conference on Machine Learning」）
- ICML 2021 (PMLR v139) #5・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Proceedings of the 38th International Conference on Machine Learning」）／年 2020（正解 2021）
- ICML 2021 (PMLR v139) #5・場面C: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Proceedings of the 38th International Conference on Machine Learning」）／年 2020（正解 2021）
- ICML 2023 (PMLR v202) #1・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 40th International Conference on Machine Learning」）
- ICML 2023 (PMLR v202) #1・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 40th International Conference on Machine Learning」）
- ICML 2023 (PMLR v202) #2・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 40th International Conference on Machine Learning」）
- ICML 2023 (PMLR v202) #2・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 40th International Conference on Machine Learning」）
- ICML 2023 (PMLR v202) #3・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 40th International Conference on Machine Learning」）
- ICML 2023 (PMLR v202) #3・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 40th International Conference on Machine Learning」）
- ICML 2023 (PMLR v202) #5・場面B: [arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 40th International Conference on Machine Learning」）
- ICML 2023 (PMLR v202) #5・場面C: [題名から照合・arXiv版] 違い: venue, type, pages, volume／会議名「」（正解「Proceedings of the 40th International Conference on Machine Learning」）
- CVPR 2023 (CVF) #1・場面B: [出版版（Crossref）] 違い: authorsAll／著者 5人（正解 5人）
- CVPR 2023 (CVF) #1・場面C: [題名から照合・DOI登録情報] 違い: authorsAll／著者 5人（正解 5人）
- JMLR v15 #1・場面A: [題名から照合・arXiv版] 違い: venue, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）
- JMLR v15 #1・場面B: [arXiv版] 違い: venue, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）
- JMLR v15 #1・場面C: [題名から照合・arXiv版] 違い: venue, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）
- JMLR v15 #3・場面A: 見つからない（題名に一致する論文を特定できませんでした。DOIまたはarXiv IDを入力してください）
- JMLR v15 #3・場面C: 見つからない（題名に一致する論文を特定できませんでした。DOIまたはarXiv IDを入力してください）
- JMLR v15 #4・場面A: [題名から照合・OpenAlexから作成（要確認）] 違い: venue, type, pages／会議名「VUBIR (Vrije Universiteit Brussel)」（正解「Journal of Machine Learning Research」）
- JMLR v15 #4・場面C: [題名から照合・OpenAlexから作成（要確認）] 違い: venue, type, pages／会議名「VUBIR (Vrije Universiteit Brussel)」（正解「Journal of Machine Learning Research」）
- JMLR v15 #5・場面A: 見つからない（書誌情報サービスに接続できませんでした。しばらくして再試行してください）
- JMLR v15 #5・場面B: [arXiv版] 違い: year, venue, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2012（正解 2014）
- JMLR v15 #5・場面C: 見つからない（書誌情報サービスに接続できませんでした。しばらくして再試行してください）
- JMLR v20 #1・場面A: [題名から照合・arXiv版] 違い: year, venue, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2017（正解 2019）
- JMLR v20 #1・場面B: [arXiv版] 違い: year, venue, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2017（正解 2019）
- JMLR v20 #1・場面C: [題名から照合・arXiv版] 違い: year, venue, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2017（正解 2019）
- JMLR v20 #2・場面A: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2019）
- JMLR v20 #2・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2019）
- JMLR v20 #2・場面C: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2019）
- JMLR v20 #3・場面A: [題名から照合・arXiv版] 違い: year, venue, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2019）
- JMLR v20 #3・場面B: [arXiv版] 違い: year, venue, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2019）
- JMLR v20 #3・場面C: [題名から照合・arXiv版] 違い: year, venue, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2019）
- JMLR v20 #4・場面A: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2017（正解 2019）
- JMLR v20 #4・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2017（正解 2019）
- JMLR v20 #4・場面C: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2017（正解 2019）
- JMLR v23 #1・場面A: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2020（正解 2022）
- JMLR v23 #1・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2020（正解 2022）
- JMLR v23 #1・場面C: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2020（正解 2022）
- JMLR v23 #2・場面A: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2022）
- JMLR v23 #2・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2022）
- JMLR v23 #2・場面C: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2018（正解 2022）
- JMLR v23 #3・場面A: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2020（正解 2022）
- JMLR v23 #3・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2020（正解 2022）
- JMLR v23 #3・場面C: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2020（正解 2022）
- JMLR v23 #4・場面A: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2020（正解 2022）
- JMLR v23 #4・場面B: [arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2020（正解 2022）
- JMLR v23 #4・場面C: [題名から照合・arXiv版] 違い: year, venue, type, pages, volume／会議名「」（正解「Journal of Machine Learning Research」）／年 2020（正解 2022）
- JMLR v23 #5・場面A: [題名から照合・OpenAlexから作成（要確認）] 違い: venue, type, pages, volume／会議名「DR-NTU (Nanyang Technological University)」（正解「Journal of Machine Learning Research」）
- JMLR v23 #5・場面C: [題名から照合・OpenAlexから作成（要確認）] 違い: venue, type, pages, volume／会議名「DR-NTU (Nanyang Technological University)」（正解「Journal of Machine Learning Research」）
