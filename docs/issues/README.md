# KIKU 未完了Issue一覧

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
