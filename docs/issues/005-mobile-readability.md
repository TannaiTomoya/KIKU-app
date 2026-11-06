# [P2] 面談中の分岐・操作ボタンの文字とタップ領域を大きくする

- 種類：UI要件の部分未達（寸法を測定済み）
- 優先順位：5 / P2
- 関連仕様：§13 日本語を読みやすく大きく表示・スマートフォン対応
- 状態：実装済み・実機確認待ち

## 現象・影響

主質問自体は大きいが、面談中に使う回答分岐と進行操作の文字がスマートフォンで9pxになる。注視と正確なタップが必要になり、会話中の素早い操作を妨げる。

## 再現手順・実測

1. 390×844pxで面談を開始し、回答分岐を表示する。
2. 「抽象的な回答」の計算済みスタイルと寸法を確認する。

実測：`font-size: 9px`、高さ `34.1875px`。420px以下のCSSで `.question-actions .button` と `.branch-options button` に9pxを指定。

## 該当箇所

[app/globals.css:2441](https://github.com/TannaiTomoya/KIKU-app/blob/main/app/globals.css#L2441) 周辺の操作ボタン、および [同:2466](https://github.com/TannaiTomoya/KIKU-app/blob/main/app/globals.css#L2466) 周辺の回答分岐。

## 完了条件

- [ ] 面談中の主要ボタン・分岐は、スマートフォンで拡大せず読める大きさにする（実装目安：14〜16px）。
- [ ] タップ領域を確保する（実装目安：高さ44px以上）。これらの数値は改善の提案値で、元仕様の指定値ではない。
- [ ] 文字を大きくしても320px／390px幅で横にはみ出さず、主要操作が欠けない。
- [ ] 文字サイズ拡大とソフトキーボード表示時も操作できる。
- [ ] 実機確認結果を残す。

## 検証証拠

[実測JSON](https://github.com/TannaiTomoya/KIKU-app/blob/main/docs/audit/2026-11-06-evidence.json) の `mobileTypography`。

## 2026-11-07 の対応

[修正・検証記録](../verification-2026-11-07.md)を参照。
