# [P2] 分岐を後から変更しても、回答済みメモと実際に聞いた質問の対応を保持する

GitHub: https://github.com/TannaiTomoya/KIKU-app/issues/9

## 優先順位

新たに見つかった不具合の1番目。記録の意味が変わるため、表示改善より先に対応する。関連 #3 / #7。

## 再現手順

1. 面談を開始し、質問6「誰かに相談しましたか？ 誰に相談しましたか？」へ移動する。
2. 「相談相手は店長でした」とメモする。
3. 質問1に戻り「困っていない」を選ぶ。
4. 質問6へ戻り、振り返り・Markdownも確認する。

## 実測

公開URLでChromium / Firefox / WebKitすべて再現。質問6が「その方法を選んでいる理由を教えていただけますか？」に変わる一方、回答は「相談相手は店長でした」のまま。
元の質問文は保存・出力されるが、見出しと回答の意味が一致しない。

## 原因

[lib/session.js:101](https://github.com/TannaiTomoya/KIKU-app/blob/c5fd291/lib/session.js#L101) のquestionTextが、分岐選択時点や回答済み状態に関係なく後続の全質問を動的に置き換える。

## 完了条件

- [ ] 回答した時点の質問文を保持し、分岐変更後もメモの意味を変えない
- [ ] 新しく聞く質問と過去に聞いた質問を区別し、元質問・既存メモを保持
- [ ] 面談・振り返り・Markdown・再読み込みで同じ対応を維持
- [ ] 「先の質問に回答→戻って分岐変更」の回帰テストを追加

証拠：[公開環境の追加検証](https://github.com/TannaiTomoya/KIKU-app/blob/main/docs/compatibility/2026-11-07-exploratory.json) の answered-question-rewritten。修正未着手。
