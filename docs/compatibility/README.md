# 端末互換性と公開記録（2026-11-07）

最新の実機結果：[iPhone 12／iOS 26.5.2](../device-validation/iphone12-ios26.5.2.md)。日本語メモの再読み込み後の保持を画面で確認。保存先から開いたMarkdownの日本語・練習表示はユーザー確認済み。その他の実機条件は継続確認。以下の過去記録の「実機未確認」はこの範囲で更新する。

公開URL：**https://kiku-interview-companion.tomobou5912.workers.dev**

特定の端末を選ぶ仕様ではなく、PC・スマートフォン・タブレットの主要ブラウザを対応目標にする。全体Issueは [#7](https://github.com/TannaiTomoya/KIKU-app/issues/7)。公開は完了、自動検証と実機確認を区別して管理する。

## 確認済みの範囲

| 構成                     | ローカル静的ビルド | 公開URLで保存・復元・出力 | 実機との差                            |
| ------------------------ | ------------------ | ------------------------- | ------------------------------------- |
| Chromiumデスクトップ     | 15/15成功          | 成功                      | Windows・Edgeは未確認                 |
| Firefoxデスクトップ      | 15/15成功          | 成功                      | macOS上のPlaywright Firefox           |
| WebKitデスクトップ       | 15/15成功          | 成功                      | Safari製品版そのものではない          |
| iPhone 13相当 / WebKit   | 15/15成功          | 成功                      | 端末エミュレーション。実iPhone未確認  |
| Pixel 7相当 / Chromium   | 15/15成功          | 成功                      | 端末エミュレーション。実Android未確認 |
| iPad第7世代相当 / WebKit | 15/15成功          | 成功                      | 端末エミュレーション。実iPad未確認    |

検証用ブラウザ：Playwright Chromium 158.0.8127.18、Firefox 159.0、WebKit 27.2（インストール時の識別）。これは検証エンジンのバージョンであり、各製品の現行安定版・1世代前の実機検証を済ませた意味ではない。

- ローカル90件成功：[集計JSON](2026-11-07-suite.json)
- 公開URLのスモーク6件成功：[集計JSON](2026-11-07-production-smoke.json)
- 公開環境の追加検証：[実測JSON](2026-11-07-exploratory.json)
- 3エンジン×320×700 / 390×844 / 844×390 / 768×1024 / 1440×900×準備・面談・振り返り＝通常表示45ケースでページの横はみ出しなし。
- CSSで全要素の計算済み文字サイズを2倍にする模擬拡大3ケースで、390px幅の振り返り画面にはみ出しを再現。ブラウザ標準ズームや実機OS文字設定とは別の試験。
- 実機のソフトキーボード・日本語IME・画面ロック復帰・VoiceOver/TalkBack/NVDA・15分模擬面談は未実施。#5／#6を継続する。

## 新たな問題と対応順

1. [#9 回答済み質問の文面が後から変わる](https://github.com/TannaiTomoya/KIKU-app/issues/9)：P2。メモと質問の意味の対応を保持する。
2. [#10 200%文字拡大時の横はみ出し](https://github.com/TannaiTomoya/KIKU-app/issues/10)：P2。Chromium/Firefoxで473px、WebKitで459pxへ横幅が増える。
3. [#11 ダイアログ名の欠落](https://github.com/TannaiTomoya/KIKU-app/issues/11)：P2。3エンジンのアクセシビリティツリーで名前が空。

いずれも公開環境で再現済み。今回の依頼に従いIssue化し、アプリ本体の追加修正は行っていない。独立レビュー担当が静的配信設定と認可正本を照合し、記録送信・共有API・DB追加がないことを確認。#9／#11の指摘は主担当がブラウザで再現した。

## 再実行

```sh
npm ci
npx playwright install chromium firefox webkit
npm run build
npm run test:compat
KIKU_TEST_URL=https://kiku-interview-companion.tomobou5912.workers.dev npm run test:compat -- -g 'A/F/G'
KIKU_TEST_URL=https://kiku-interview-companion.tomobou5912.workers.dev node scripts/audit-compat.mjs
```

通常の互換性テストは専用ポート3100で検証用サーバーを開始・終了する。GitHub Actionsにも6構成を追加。公開URLでのテストは隔離されたブラウザと架空データを利用し、普段のブラウザの記録を操作しない。

## Cloudflare Workers

- Worker名：`kiku-interview-companion`
- Version ID：`3c3a686b-2091-4779-a6c5-563efdbc6111`
- Wrangler：4.158.0
- 方式：Next.js静的エクスポート `out/` をStatic Assetsで公開。アプリのサーバー処理・DBなし。
- `wrangler deploy --dry-run`成功、同名Worker未作成を確認して新規公開。
- HTTPSルート200、存在しないパス404、公開URLのブラウザテストでHTML/JS/CSSの読み込みを確認。
- [Cloudflare公式のStatic Assets手順](https://developers.cloudflare.com/workers/static-assets/get-started/)に基づく。設定は `wrangler.jsonc`。

再デプロイ：

```sh
npx wrangler login
npm run deploy
```

ログイン済みならloginは不要。認証情報はWranglerのローカル設定で管理し、ソースやIssueに保存しない。GitHubへのpushによる自動公開は設定していない。

## 記録の保存先

面談記録は、利用した端末・ブラウザ・オリジンのlocalStorageに保存される。公開URLを別端末で開いても記録は自動同期されない。公開したのはアプリのHTML/JS/CSSであり、既存の面談記録はアップロードされていない。

localhost／127.0.0.1とworkers.devは別の保存領域。既存のローカル記録は元のURLで開き、「Markdownを保存」またはコピーで手元に退避する。現在Markdownのインポート機能はないため、退避した記録は別ファイルとして保管する。公開URLでの記録は新しい保存領域から始まる。
