# KIKU 未完了Issue一覧

## 8テラス共同道案内Mock（2026-11-08）

既存#1〜#20と重複しないことを確認して登録。P0を実装し、P1/P2は実際の評価後まで開発しません。[操作・検証記録](../8terrace-mock.md)。

| 優先度 | GitHub Issue | ローカル本文 | 状態 |
| --- | --- | --- | --- |
| P0 | [#21 共同道案内の最小デモ](https://github.com/TannaiTomoya/KIKU-app/issues/21) | [本文](021-8terrace-mock.md) | 公開済み、実機確認は未実施 |
| P0 | [#22 スマホ操作困難への対応](https://github.com/TannaiTomoya/KIKU-app/issues/22) | [本文](022-8terrace-phone-ux.md) | 公開済み、実機確認は未実施 |
| P1 | [#23 受付職員によるMock評価](https://github.com/TannaiTomoya/KIKU-app/issues/23) | [本文](023-8terrace-validation.md) | 面談未実施・未完了。質問を1問に絞り、共有URLを開くまでの手順を検証項目に追加 |
| P2 | [#24 別端末間の同期](https://github.com/TannaiTomoya/KIKU-app/issues/24) | [本文](024-8terrace-realtime-future.md) | 登録のみ、#23の検証後に判断 |
| P2 | [#25 位置共有・電話自動化の調査](https://github.com/TannaiTomoya/KIKU-app/issues/25) | [本文](025-8terrace-location-phone-research.md) | 調査Issue登録のみ |
| P0 | [#26 実際の地図で位置関係を示す](https://github.com/TannaiTomoya/KIKU-app/issues/26) | [記録](../8terrace-mock.md) | 公開済み・未コミット。国道4号のピン位置は要確認 |
| P0 | [#27 選択前後の違いを一目で分かるようにする](https://github.com/TannaiTomoya/KIKU-app/issues/27) | [記録](../8terrace-mock.md) | 公開済み・未コミット |
| P1 | [#28 「できること」の表示と質問の1問化](https://github.com/TannaiTomoya/KIKU-app/issues/28) | [記録](../8terrace-mock.md) | 公開済み・未コミット（上部説明と質問は#29で再構成） |
| P0 | [#29 体験を先に：スマホのタブ切り替えと説明の短縮](https://github.com/TannaiTomoya/KIKU-app/issues/29) | [記録](../8terrace-mock.md) | 公開済み・未コミット |

## KIKU本体の既存課題

**最新の優先順位は[UX改善ロードマップ](../ux-roadmap.md)を参照。** #9をP0へ、新規#12・#14・#13をP0、新規#15・#16と既存#5・#6・#7・#10・#11をP1として再整理した。以下は過去の監査・対応時点の記録を含む。

2026-11-07にGitHub登録済み。修正を進め、#1〜#4を対応済みとしました。#5は実装済み・実機確認待ち、#6は実機／15分通し確認待ちです。[検証結果](../verification-2026-11-07.md)を参照してください。

P1は記録の保持に関わるため先に修正し、P2は質問進行、モバイル操作、実機確認の順で進めます。各Issue本文に根拠・再現手順・完了条件を記載しています。最新の進捗はGitHubで管理します。

| 順位 | 優先度 | Issue                                                                                                | 種別             | ローカルの本文                          |
| ---- | ------ | ---------------------------------------------------------------------------------------------------- | ---------------- | --------------------------------------- |
| 1    | P1     | [#1 削除失敗・キャンセル後の記録消失を防ぐ](https://github.com/TannaiTomoya/KIKU-app/issues/1)       | 再現済み不具合   | [本文](001-failed-delete.md)            |
| 2    | P1     | [#2 別タブ競合中の未保存メモを退避する](https://github.com/TannaiTomoya/KIKU-app/issues/2)           | 再現済み不具合   | [本文](002-unsaved-conflict.md)         |
| 3    | P2     | [#3 「困っていない」を主質問・後続進行へ反映する](https://github.com/TannaiTomoya/KIKU-app/issues/3) | 要件の部分未達   | [本文](003-no-problem-flow.md)          |
| 4    | P2     | [#4 質問移動後に主質問を見える位置へ移す](https://github.com/TannaiTomoya/KIKU-app/issues/4)         | 再現済みUI不具合 | [本文](004-mobile-question-position.md) |
| 5    | P2     | [#5 モバイルの文字・タップ領域を大きくする](https://github.com/TannaiTomoya/KIKU-app/issues/5)       | UI要件の部分未達 | [本文](005-mobile-readability.md)       |
| 6    | P2     | [#6 実機・15分面談の通し確認](https://github.com/TannaiTomoya/KIKU-app/issues/6)                     | 未検証タスク     | [本文](006-real-device-acceptance.md)   |

[要件との照合・検証範囲](../audit/2026-11-06.md)。AI・認証・DBなど、元仕様で対象外の機能はこの未完了一覧に含めていません。

## 端末対応・公開の追加Issue

2026-11-07の追加依頼を反映。全体対応はP1の#7で管理し、公開#8は完了。新たな不具合は次の順で対応する。詳細は[端末互換性・公開記録](../compatibility/README.md)。

| 順位 | 優先度 | Issue                                                                                       | 状態                           |
| ---- | ------ | ------------------------------------------------------------------------------------------- | ------------------------------ |
| 全体 | P1     | [#7 PC・iPhone・Android・タブレット対応](https://github.com/TannaiTomoya/KIKU-app/issues/7) | 自動検証済み、実機未完了       |
| 1    | P2     | [#9 回答済み質問とメモの対応保持](https://github.com/TannaiTomoya/KIKU-app/issues/9)        | 再現済み、未修正               |
| 2    | P2     | [#10 文字200%拡大時の横はみ出し](https://github.com/TannaiTomoya/KIKU-app/issues/10)        | 模擬拡大で再現済み、未修正     |
| 3    | P2     | [#11 ダイアログの読み上げ名](https://github.com/TannaiTomoya/KIKU-app/issues/11)            | 名前欠落を再現済み、未修正     |
| 4    | P2     | [#5 モバイル操作の実機確認](https://github.com/TannaiTomoya/KIKU-app/issues/5)              | #10と連携                      |
| 5    | P2     | [#6 各端末の実機・15分面談検証](https://github.com/TannaiTomoya/KIKU-app/issues/6)          | 公開URL準備済み                |
| 完了 | P1     | [#8 workers.dev公開](https://github.com/TannaiTomoya/KIKU-app/issues/8)                     | 公開と公開URLの6構成テスト成功 |
