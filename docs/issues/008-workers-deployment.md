# [P1] workers.devへ静的アプリを公開し、各端末からHTTPSで利用可能にする

## 目的

PC内の127.0.0.1だけでなく、スマートフォンやタブレットから開ける配信先を用意する。

## 実装方針

Next.jsの静的出力out/をCloudflare Workers Static Assetsで配信。面談記録は引き続き各ブラウザのlocalStorageのみ。コード・静的資産を公開し、ブラウザ内の面談データはアップロードしない。

## 完了条件

- [x] Wrangler設定と再現可能なdeployコマンドをリポジトリに追加
- [x] 認証済みCloudflareアカウントへデプロイし、実際のworkers.dev URLを記録
- [x] 公開URLのHTTPS・HTML・JS/CSS・404を確認
- [x] 公開URLで面談開始→保存→再読み込み→出力を確認
- [x] localhostと公開URLの保存領域が別であること、既存記録の退避手順を説明
- [x] デプロイ手順と残る実機確認を記載

関連：#7、#6。2026-11-07のユーザー依頼に基づくデプロイ。

## 完了（2026-11-07）

公開URL：https://kiku-interview-companion.tomobou5912.workers.dev
Cloudflare Version ID：3c3a686b-2091-4779-a6c5-563efdbc6111

- wrangler 4.158.0 / Static Assets out/、dry-run成功、既存同名Workerが存在しないことを確認して新規作成
- HTTPSルート200、存在しないパス404、6ブラウザ構成でJS/CSS読み込み・面談開始・保存・再読み込み・Markdownダウンロード・完了保存を確認（6/6成功）
- [配信・互換性検証記録](https://github.com/TannaiTomoya/KIKU-app/blob/main/docs/compatibility/README.md)
- 記録は各ブラウザのlocalStorageのみ。localhost上の既存記録はその画面でMarkdownに退避。公開URLへ自動移行・同期しない。
- 追加不具合 #9 #10 #11 は別Issueで追跡。全端末の実機確認を完了した意味ではない。
