# 営業日報システム API仕様書

> [要件定義書](requirements.md) と [画面設計書](SCREEN_DESIGN.md) に基づく。API の方式、パス、認証方法などは両書にないため、本書で定めたもの。

## 1. 共通仕様

### 1.1 基本

| 項目 | 内容 |
|---|---|
| 方式 | REST、HTTPS |
| ベースパス | `/api/v1` |
| データ形式 | JSON（`Content-Type: application/json; charset=utf-8`） |
| 項目名 | snake_case |
| 日付 | `YYYY-MM-DD` |
| 時刻 | `HH:MM` |
| 日時 | ISO 8601（例 `2026-12-11T18:30:00+09:00`） |
| タイムゾーン | 「当日」「未来日」は日本時間で判定する |

### 1.2 認証

- ログインに成功すると、セッションCookie（`HttpOnly`、`Secure`、`SameSite=Lax`）を発行する。
- `POST`、`PUT`、`DELETE` には、ログインまたは `GET /auth/me` で受け取る `csrf_token` を `X-CSRF-Token` ヘッダーに付ける。ログインは対象外。
- ログイン以外のAPIは認証が必要。
- 権限は、すべてサーバー側で確認する。
- 無効化された営業のセッションは、以降のリクエストで `401` とする。
- セッションは、最後のリクエストから30分で失効する。リクエストのたびに30分を数え直す。失効後のリクエストは `401`。

### 1.3 ページ分け

一覧APIは `page`（初期値1）と `per_page`（初期値20、最大100）を受け付け、次の形で返す。最大を超える値は `422`。

```json
{
  "items": [],
  "pagination": { "page": 1, "per_page": 20, "total_count": 0, "total_pages": 0 }
}
```

### 1.4 エラー

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "入力内容に誤りがあります",
    "details": [
      { "field": "visits[0].content", "message": "訪問内容を入力してください" }
    ]
  }
}
```

| ステータス | code | 内容 |
|---|---|---|
| 400 | `BAD_REQUEST` | JSONやパラメータの形式が不正 |
| 401 | `UNAUTHORIZED` | 未ログイン、セッション切れ、認証失敗 |
| 403 | `FORBIDDEN` | 権限がない、CSRFトークンが不正 |
| 404 | `NOT_FOUND` | 対象が存在しない |
| 409 | `CONFLICT` | 重複（同じ日の日報、顧客コード、社員番号、メールアドレス） |
| 422 | `VALIDATION_ERROR` | 入力チェックの違反 |
| 500 | `INTERNAL_ERROR` | サーバー内部のエラー |

## 2. エンドポイント一覧

| No | メソッド | パス | 内容 | 利用者 | 画面 |
|---|---|---|---|---|---|
| A-01 | POST | `/auth/login` | ログイン | 全員 | S-01 |
| A-02 | POST | `/auth/logout` | ログアウト | ログイン中 | 共通 |
| A-03 | GET | `/auth/me` | ログイン中の利用者を取得 | ログイン中 | 共通 |
| R-01 | GET | `/reports` | 日報一覧 | ログイン中 | S-02 |
| R-02 | POST | `/reports` | 日報作成 | ログイン中 | S-03 |
| R-03 | GET | `/reports/{report_id}` | 日報詳細 | 作成者、直属の上長 | S-03、S-04 |
| R-04 | PUT | `/reports/{report_id}` | 日報更新 | 作成者 | S-03 |
| C-01 | POST | `/reports/{report_id}/comments` | コメント投稿 | 直属の上長 | S-04 |
| C-02 | PUT | `/comments/{comment_id}` | コメント編集 | 投稿者 | S-04 |
| C-03 | DELETE | `/comments/{comment_id}` | コメント削除 | 投稿者 | S-04 |
| M-01 | GET | `/customers` | 顧客一覧 | ログイン中 | S-02、S-03、S-05 |
| M-02 | GET | `/customers/{customer_id}` | 顧客詳細 | 管理者 | S-06 |
| M-03 | POST | `/customers` | 顧客登録 | 管理者 | S-06 |
| M-04 | PUT | `/customers/{customer_id}` | 顧客更新・無効化 | 管理者 | S-06 |
| M-05 | GET | `/sales-staff` | 営業一覧 | 管理者 | S-07、S-08 |
| M-06 | GET | `/sales-staff/{sales_staff_id}` | 営業詳細 | 管理者 | S-08 |
| M-07 | POST | `/sales-staff` | 営業登録 | 管理者 | S-08 |
| M-08 | PUT | `/sales-staff/{sales_staff_id}` | 営業更新・無効化 | 管理者 | S-08 |
| M-09 | GET | `/sales-staff/viewable` | 日報を閲覧できる営業の一覧 | ログイン中 | S-02 |

## 3. 認証API

### A-01 ログイン `POST /auth/login`

リクエスト

```json
{ "email": "yamada@example.com", "password": "********" }
```

レスポンス `200`

```json
{
  "user": {
    "sales_staff_id": 1,
    "name": "山田太郎",
    "is_admin": false,
    "has_subordinates": false
  },
  "csrf_token": "..."
}
```

- 認証失敗と無効な営業は、どちらも `401`。メッセージは「メールアドレスまたはパスワードが違います」。

### A-02 ログアウト `POST /auth/logout`

セッションを破棄する。レスポンス `204`。

### A-03 利用者取得 `GET /auth/me`

レスポンス `200`（A-01と同じ形）。

## 4. 日報API

### R-01 日報一覧 `GET /reports`

| クエリ | 型 | 必須 | 内容 |
|---|---|---|---|
| `from` | date | ― | 報告日の開始 |
| `to` | date | ― | 報告日の終了。`from` より前の場合は `422` |
| `sales_staff_id` | int | ― | 作成者。本人か直属の部下以外は `403` |
| `customer_id` | int | ― | その顧客の訪問記録を含む日報に絞る |
| `page`、`per_page` | int | ― | 1.3を参照 |

レスポンス `200`

```json
{
  "items": [
    {
      "report_id": 100,
      "report_date": "2026-12-11",
      "sales_staff": { "sales_staff_id": 1, "name": "山田太郎" },
      "visit_customer_names": ["A社", "B社", "C社"],
      "comment_count": 2
    }
  ],
  "pagination": { "page": 1, "per_page": 20, "total_count": 1, "total_pages": 1 }
}
```

- 返すのは、本人の日報と、現在の直属の部下の日報。
- 報告日の新しい順、同じ日は社員番号順。
- `visit_customer_names` は訪問記録の表示順。重複は除く。
- 当日の日報があるかは、`from` と `to` に当日、`sales_staff_id` に本人を指定して確認する。

### R-02 日報作成 `POST /reports`

リクエスト

```json
{
  "report_date": "2026-12-11",
  "problem": "A社の値引き要望への対応を相談したい。",
  "plan": "A社向けの見積を作成する。",
  "visits": [
    { "customer_id": 10, "visit_time": "10:00", "content": "新製品の提案を行った。" },
    { "customer_id": 11, "visit_time": null, "content": "見積内容を説明した。" }
  ]
}
```

| 項目 | 型 | 必須 | 入力チェック |
|---|---|---|---|
| `report_date` | date | ○ | 未来日は不可 |
| `problem` | string | ― | 2,000文字以内 |
| `plan` | string | ― | 2,000文字以内 |
| `visits` | array | ○ | 0件も可（空配列） |
| `visits[].customer_id` | int | ○ | 有効な顧客 |
| `visits[].visit_time` | string | ― | `HH:MM` |
| `visits[].content` | string | ○ | 1〜1,000文字 |

- 作成者はログイン中の利用者とする。
- 訪問記録の表示順は、配列の順とする。
- レスポンス `201`（R-03と同じ形）。
- 同じ報告日の日報がある場合は `409`。`error.existing_report_id` に既存の日報IDを返す。

### R-03 日報詳細 `GET /reports/{report_id}`

レスポンス `200`

```json
{
  "report_id": 100,
  "report_date": "2026-12-11",
  "sales_staff": { "sales_staff_id": 1, "name": "山田太郎" },
  "problem": "A社の値引き要望への対応を相談したい。",
  "plan": "A社向けの見積を作成する。",
  "visits": [
    {
      "visit_id": 500,
      "customer": { "customer_id": 10, "company_name": "A社", "is_active": true },
      "visit_time": "10:00",
      "content": "新製品の提案を行った。"
    }
  ],
  "comments": [
    {
      "comment_id": 900,
      "target_type": "PROBLEM",
      "body": "明日10時に打ち合わせましょう。",
      "commenter": { "sales_staff_id": 2, "name": "佐藤花子" },
      "created_at": "2026-12-11T18:30:00+09:00",
      "updated_at": "2026-12-11T18:30:00+09:00",
      "can_edit": false
    }
  ],
  "permissions": { "can_edit": true, "can_comment": false }
}
```

- 作成者本人と、現在の直属の上長以外は `403`。
- `comments` は投稿の古い順。
- `permissions` と `can_edit` は、画面のボタン表示の判定に使う。コメントの `can_edit` は、投稿者本人で、かつ日報を閲覧できる場合のみ `true`。

### R-04 日報更新 `PUT /reports/{report_id}`

R-02と同じ項目を送る。ただし `report_date` は変更できないため送らない。

- `visits` は全件を送る。既存の行は `visit_id` を付け、新しい行は付けない。送られなかった既存の行は削除する。
- 他の日報の `visit_id` を指定した場合は `422`。
- 無効な顧客は、既存の行で顧客を変えない場合に限り指定できる。
- レスポンス `200`（R-03と同じ形）。

## 5. コメントAPI

### C-01 コメント投稿 `POST /reports/{report_id}/comments`

```json
{ "target_type": "PROBLEM", "body": "明日10時に打ち合わせましょう。" }
```

| 項目 | 必須 | 入力チェック |
|---|---|---|
| `target_type` | ○ | `PROBLEM` または `PLAN` |
| `body` | ○ | 1〜1,000文字 |

- レスポンス `201`（R-03の `comments` の1件と同じ形）。
- 現在の直属の上長以外は `403`。

### C-02 コメント編集 `PUT /comments/{comment_id}`

```json
{ "body": "明日11時に変更します。" }
```

レスポンス `200`。投稿者以外は `403`。投稿者でも、その日報を閲覧できない（現在の直属の上長でなくなった）場合は `403`。

### C-03 コメント削除 `DELETE /comments/{comment_id}`

レスポンス `204`。投稿者以外は `403`。投稿者でも、その日報を閲覧できない（現在の直属の上長でなくなった）場合は `403`。

## 6. 顧客マスタAPI

### M-01 顧客一覧 `GET /customers`

| クエリ | 内容 |
|---|---|
| `keyword` | 顧客コードと会社名の部分一致 |
| `include_inactive` | `true` で無効な顧客も返す。初期値 `false` |
| `page`、`per_page` | 1.3を参照 |

- 顧客コード順に返す。
- `items` の各要素は、M-02のレスポンスと同じ形。

### M-02 顧客詳細 `GET /customers/{customer_id}`

```json
{
  "customer_id": 10,
  "customer_code": "C0001",
  "company_name": "A社",
  "contact_name": "鈴木一郎",
  "address": "東京都...",
  "phone": "03-0000-0000",
  "is_active": true
}
```

### M-03 顧客登録 `POST /customers` ／ M-04 顧客更新 `PUT /customers/{customer_id}`

M-02の項目から `customer_id` を除いて送る。レスポンスはM-02と同じ形で、登録は `201`、更新は `200`。

| 項目 | 必須 | 入力チェック |
|---|---|---|
| `customer_code` | ○ | 半角英数20文字以内。重複は `409` |
| `company_name` | ○ | 100文字以内 |
| `contact_name` | ― | 50文字以内 |
| `address` | ― | 200文字以内 |
| `phone` | ― | 数字とハイフン、20文字以内 |
| `is_active` | ○ | 真偽値。`false` で無効化 |

## 7. 営業マスタAPI

### M-05 営業一覧 `GET /sales-staff`

| クエリ | 内容 |
|---|---|
| `keyword` | 社員番号と氏名の部分一致 |
| `include_inactive` | `true` で無効な営業も返す。初期値 `false` |
| `page`、`per_page` | 1.3を参照 |

- 社員番号順に返す。
- `items` の各要素は、M-06のレスポンスから `active_subordinate_count` を除いた形。

### M-06 営業詳細 `GET /sales-staff/{sales_staff_id}`

```json
{
  "sales_staff_id": 1,
  "employee_code": "E0001",
  "name": "山田太郎",
  "email": "yamada@example.com",
  "department": "第一営業",
  "manager": { "sales_staff_id": 2, "name": "佐藤花子" },
  "is_admin": false,
  "is_active": true,
  "active_subordinate_count": 0
}
```

- `active_subordinate_count` は、無効化するときの警告表示に使う。
- パスワードとパスワードハッシュは、どのAPIでも返さない。

### M-07 営業登録 `POST /sales-staff` ／ M-08 営業更新 `PUT /sales-staff/{sales_staff_id}`

レスポンスはM-06と同じ形で、登録は `201`、更新は `200`。

| 項目 | 必須 | 入力チェック |
|---|---|---|
| `employee_code` | ○ | 半角英数20文字以内。重複は `409` |
| `name` | ○ | 50文字以内 |
| `email` | ○ | メール形式。重複は `409` |
| `password` | 登録時○ | 8文字以上。更新時は指定した場合のみ再設定 |
| `department` | ― | 100文字以内 |
| `manager_id` | ― | 有効な営業。本人と、本人の部下（下位を含む）は不可。変更しない場合は、現在の上長が無効でも可 |
| `is_admin` | ○ | 自分自身の管理者権限は外せない |
| `is_active` | ○ | 自分自身は無効化できない |

### M-09 閲覧できる営業の一覧 `GET /sales-staff/viewable`

本人と直属の部下を、社員番号順に返す。無効な部下も含む。ページ分けはしない。

```json
{
  "items": [
    { "sales_staff_id": 1, "name": "山田太郎", "is_active": true },
    { "sales_staff_id": 3, "name": "田中次郎", "is_active": true }
  ]
}
```

## 8. 決定事項

| No | 項目 | 決定内容 |
|---|---|---|
| 1 | 画面以外（別のシステムやモバイルアプリ）からのAPI利用 | なし。ブラウザからのみ使い、Cookie認証とする |
| 2 | 同じ日報を複数の端末で編集したときの競合 | 防がない。後から保存した内容で上書きする |
| 3 | ログイン失敗が続いた場合 | アカウントをロックしない |
| 4 | セッションの有効期限 | 最後の操作から30分 |
