<!-- BEGIN authorization-guard-ja -->
## 認可ガード（authorization-guard-ja）

次の実装・レビューでは、コードを書く前に必ずスキル `authorization-guard-ja` を読み込み、その手順に従うこと。

- レコードの登録・一覧・詳細・編集・削除・エクスポート
- URL やリクエストでレコードの ID を受け取る処理
- 所有者、ロール、管理者、チーム、テナント、RLS が関わる変更

認可ルールの正本は `docs/authorization.md`。正本で決まっていない認可ルールは推測で決めず、人間に確認すること。
認可テストの期待値を、正本の更新なしに書き換えたり、skip・削除したりしないこと。
<!-- END authorization-guard-ja -->
