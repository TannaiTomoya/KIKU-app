# [P1] 文字を200%に拡大したときの進行表示の横はみ出しを解消する

最新検証：新UIで日本語保存・縦横/狭画面・模擬15分・Markdown本文を公開URLで6構成18件追加し成功。実機とは区別。[実機確認手順・未記入の結果票](../device-validation/README.md)を整備。残る実機条件は未完了のためopen。

最新：新UIでの文字200%・キーボード操作の修正を実装。単体25件、通常機能126件＋追加24件成功。[検証記録](../accessibility-verification.md)。実機の文字設定・読み上げは未確認のためopenを継続。

## 最新の優先順位（2026-11-07）

優先度：P1。以下の監査時点の順位より、本項と[UX実装順](../ux-roadmap.md)を優先する。

新UXの公開前に対応する横断課題。#5/#7と連携し、#12/#13/#15でレイアウトを変更した場合も再検証する。ローカルで進行表示の折り返しを修正中。文字200%・3画面の検証と公開反映は未完了。実機確認も残る。

GitHub: https://github.com/TannaiTomoya/KIKU-app/issues/10

## 優先順位

新たに見つかった不具合の2番目。文字を大きくして使う利用者への影響。関連 #5 / #7。

## 再現手順

1. 390×844pxで面談を開始し、振り返りへ移動。
2. 各要素の計算済みfont-sizeを取得し、CSSで2倍へ変更（文字拡大の模擬試験）。
3. ページ幅と進行表示「3 振り返り」の右端を測る。
   再現コマンド：KIKU_TEST_URL=https://kiku-interview-companion.tomobou5912.workers.dev node scripts/audit-compat.mjs

## 実測

- Chromium / Firefox：画面幅390pxに対してscrollWidth=473px、進行表示右端は約433.5px
- WebKit：scrollWidth=459px、進行表示右端は約418.2px
- 通常文字サイズの320/390/844/768/1440pxでは、3画面に横はみ出しなし

これはCSSによる模擬拡大の結果。実機OSの文字サイズ設定、Safariのページズーム、ブラウザ標準の文字拡大は別途確認が必要。

## 原因候補

app/globals.cssの.stepper / .step / .step-connectorの固定寸法・nowrapによって文字拡大に追従できない。

## 完了条件

- [x] 進行表示が文字拡大に応じて折り返すか、十分な幅に収まる
- [x] 200%文字拡大でページ全体に不要な横スクロールが発生しない
- [ ] PCの標準ズームとiOS/Android実機の文字設定でも主要操作を確認
- [x] 320px・390px、準備・面談・振り返りの回帰検証を追加

証拠：[追加検証JSON](https://github.com/TannaiTomoya/KIKU-app/blob/main/docs/compatibility/2026-11-07-exploratory.json) のtextScale=2。当初の再現記録。実装修正と自動検証は完了し、実機確認待ち。
