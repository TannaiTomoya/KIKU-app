# [P1] 削除・未保存破棄ダイアログに読み上げ用の名前を付ける

最新検証：新UIで日本語保存・縦横/狭画面・模擬15分・Markdown本文を公開URLで6構成18件追加し成功。実機とは区別。[実機確認手順・未記入の結果票](../device-validation/README.md)を整備。残る実機条件は未完了のためopen。

最新：新UIでの文字200%・キーボード操作の修正を実装。単体25件、通常機能126件＋追加24件成功。[検証記録](../accessibility-verification.md)。実機の文字設定・読み上げは未確認のためopenを継続。

## 最新の優先順位（2026-11-07）

優先度：P1。以下の監査時点の順位より、本項と[UX実装順](../ux-roadmap.md)を優先する。

新UXの公開前に対応する横断課題。ローカルで共通Modalの見出しとaria-labelledbyの関連付けを追加済みだが、ブラウザ回帰・公開反映は未完了。VoiceOver/TalkBack/NVDA等の実機読み上げ確認も未完了。

GitHub: https://github.com/TannaiTomoya/KIKU-app/issues/11

## 優先順位

新たに見つかった不具合の3番目。スクリーンリーダー利用者への確認内容の伝達を改善する。関連 #7。

## 再現手順

1. 面談記録を保存し、記録一覧から個別削除を開く。
2. dialogのアクセシビリティツリーを確認する。

## 実測

Chromium / Firefox / WebKitの3エンジンでdialogの名前が空。内部の見出し「この面談記録を削除しますか？」は存在するが、dialogのaria-labelledbyとaria-labelはいずれもnull。
Playwright ariaSnapshotは「- dialog:」と返す。
実際のVoiceOver / TalkBack / NVDAの読み上げは未確認。ブラウザのアクセシビリティツリーで確認した問題として記録する。

## 該当箇所

[components/ui.js:150](https://github.com/TannaiTomoya/KIKU-app/blob/c5fd291/components/ui.js#L150) の共通Modal。削除・ガイド・コピー・未保存破棄確認に影響。

## 完了条件

- [x] 見出しに一意なIDを付け、dialogのaria-labelledbyで関連付ける
- [x] 各ダイアログをroleと名前で特定できる回帰テストを追加
- [x] キーボードのフォーカス移動・Escape・キャンセルが保たれる
- [ ] 実機読み上げでダイアログ名と操作内容が伝わることを確認

証拠：[追加検証JSON](https://github.com/TannaiTomoya/KIKU-app/blob/main/docs/compatibility/2026-11-07-exploratory.json) のdialog-name。当初の再現記録。実装修正と自動検証は完了し、実機確認待ち。
