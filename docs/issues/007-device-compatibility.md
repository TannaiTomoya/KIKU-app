# [P1] PC・iPhone・Android・タブレットの対応範囲と互換性検証を整備する

## 目的

特定端末に限定せず、PC・スマートフォン・タブレットの主要ブラウザから同じHTTPS URLでKIKUを利用できる状態にする。

## 対応目標

- PC：Windows / macOS のChrome・Edge・Firefox、macOS Safari
- スマートフォン：iPhone Safari、Android Chrome
- タブレット：iPad Safari、Android Chrome
- 画面：幅320px以上、縦横表示、文字拡大200%、タッチとキーボード
- 原則として各ブラウザの現行安定版と1世代前を確認対象とし、実測したOS・バージョン・端末を記録する。全機種・旧ブラウザの無条件保証とは扱わない。

## 完了条件

- [ ] 上記対応表に、実機確認済み／ブラウザエミュレーション済み／未確認を記載
- [ ] 準備→面談→振り返り、保存・再開、Markdown出力・削除が主要ブラウザで動作
- [ ] 320px・縦横・200%文字拡大・ソフトキーボードで主要操作が欠けない
- [ ] 入力途中の画面ロック・復帰・再読み込みを実機で検証
- [ ] HTTPS公開URLを準備し、端末別localStorage保存・自動同期なしを説明
- [ ] 実測不具合を再現手順・影響・優先度付きで子Issueに登録し、リリースを妨げる問題を解消

## 関連

#5 モバイルの読みやすさ、#6 実機と15分通し検証を継続利用。今回、Chromium / Firefox / WebKitとiPhone・Android・iPad相当の6構成を自動検証に追加する。
端末間同期・認証・DB追加はこのIssueに含めない。

## 2026-11-07 の進捗

- #8 完了：[workers.dev公開URL](https://kiku-interview-companion.tomobou5912.workers.dev)
- 6構成の自動テスト90/90成功、公開URLでのスモークテスト6/6成功
- 3エンジン×5画面サイズ×3画面の通常表示45ケースで横はみ出しなし
- 文字200%の模擬拡大3ケースで横はみ出しを確認
- 追加不具合の対応順：#9 回答済み質問の履歴 → #10 文字拡大 → #11 ダイアログ名
- #5 モバイル実機、#6 実機・15分面談は未完了。Windows/Edge、実際のSafari、旧バージョン、実機IME・読み上げは未確認
- [対応表・検証記録](https://github.com/TannaiTomoya/KIKU-app/blob/main/docs/compatibility/README.md)

公開・自動検証は進んだが、全対応目標の完了ではないため本Issueはopenを継続する。
