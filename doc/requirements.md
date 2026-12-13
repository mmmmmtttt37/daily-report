# 営業日報システム 要件定義書

> 未決の項目はありません。決定した内容は「7. 決定事項」を参照してください。

## 1. 目的

営業担当者が日々の訪問内容、課題・相談、翌日の予定を報告し、上長がコメントで支援できるようにする。

## 2. 利用者と権限

| 利用者 | できること |
|---|---|
| 営業 | 自分の日報の作成・編集・閲覧、コメントの閲覧 |
| 上長 | 営業の操作に加え、部下の日報の閲覧と、Problem・Planへのコメント |
| 管理者 | 顧客マスタ・営業マスタの管理 |

- 上長は営業マスタの「上長」項目で判定する。上長も営業マスタに登録する。
- 管理者は営業マスタの管理者フラグで判定する。管理者は営業や上長を兼ねられる。
- 他人の日報を閲覧できるのは、その営業の直属の上長のみとする。管理者でも他人の日報は閲覧できない。

## 3. 機能要件

| ID | 機能 | 内容 |
|---|---|---|
| F-01 | ログイン | メールアドレスとパスワードで認証する。初期パスワードは管理者が設定し、利用者自身が変更する画面はない |
| F-02 | 日報の作成・編集 | 報告日、訪問記録、Problem、Planを入力する |
| F-03 | 訪問記録の入力 | 顧客を顧客マスタから選び、訪問内容を記入する。行の追加・削除ができる |
| F-04 | 日報の保存 | 保存すると、直属の上長がすぐに閲覧できる。下書きと提出の区別はない |
| F-05 | 日報の一覧・検索 | 期間、営業、顧客で絞り込む。閲覧できる日報のみ表示する |
| F-06 | 日報の詳細表示 | 訪問記録、Problem、Plan、コメントを表示する |
| F-07 | コメント | 上長がProblemとPlanのそれぞれに投稿する。複数件投稿できる |
| F-08 | 顧客マスタ管理 | 顧客の登録・更新・無効化 |
| F-09 | 営業マスタ管理 | 営業の登録・更新・無効化、上長の設定 |

## 4. 業務ルール

1. 日報は、営業1人につき1日1件とする。
2. 訪問記録は1つの日報に複数行追加できる。同じ顧客を複数行登録してもよい（同日の再訪問）。
3. 訪問のない日（内勤日など）も、訪問記録0件で保存できる。
4. ProblemとPlanは、日報ごとに1つずつの自由記述欄とする。
5. 保存後も本人は日報を修正できる。承認や差し戻しはない。
6. コメントは投稿者本人のみ編集・削除できる。ただし、日報を閲覧できなくなった（上長でなくなった）後は、編集・削除もできない。営業からの返信機能はない。
7. 顧客と営業は物理削除せず無効化し、過去の日報の表示を保つ。無効な顧客は新規の訪問記録で選択できない。

## 5. 非機能要件

| 区分 | 内容 |
|---|---|
| 利用環境 | Webアプリケーション。PCとスマートフォンのブラウザに対応（外出先から入力するため） |
| セキュリティ | 通信はHTTPS。パスワードはハッシュ化して保存。権限チェックはサーバー側で行う |
| 性能 | 通常の画面表示は3秒以内。利用者（営業）は最大100人 |
| バックアップ | 1日1回取得する |

## 6. データ設計

### 6.1 ER図

```mermaid
erDiagram
    SALES_STAFF |o--o{ SALES_STAFF : "上長である"
    SALES_STAFF ||--o{ DAILY_REPORT : "作成する"
    DAILY_REPORT ||--o{ VISIT_RECORD : "含む"
    CUSTOMER ||--o{ VISIT_RECORD : "訪問される"
    DAILY_REPORT ||--o{ COMMENT : "受ける"
    SALES_STAFF ||--o{ COMMENT : "投稿する"
    SALES_STAFF ||--o{ SESSION : "ログインする"

    SALES_STAFF {
        bigint sales_staff_id PK "営業ID"
        varchar employee_code UK "社員番号"
        varchar name "氏名"
        varchar email UK "メールアドレス"
        varchar password_hash "パスワードハッシュ"
        varchar department "所属部署"
        bigint manager_id FK "上長の営業ID(NULL可)"
        boolean is_admin "管理者フラグ"
        boolean is_active "有効フラグ"
        timestamp created_at "作成日時"
        timestamp updated_at "更新日時"
    }

    CUSTOMER {
        bigint customer_id PK "顧客ID"
        varchar customer_code UK "顧客コード"
        varchar company_name "会社名"
        varchar contact_name "先方担当者名"
        varchar address "住所"
        varchar phone "電話番号"
        boolean is_active "有効フラグ"
        timestamp created_at "作成日時"
        timestamp updated_at "更新日時"
    }

    DAILY_REPORT {
        bigint report_id PK "日報ID"
        bigint sales_staff_id FK "作成者"
        date report_date "報告日"
        text problem "課題・相談"
        text plan "明日やること"
        timestamp created_at "作成日時"
        timestamp updated_at "更新日時"
    }

    VISIT_RECORD {
        bigint visit_id PK "訪問記録ID"
        bigint report_id FK "日報ID"
        bigint customer_id FK "顧客ID"
        text content "訪問内容"
        time visit_time "訪問時刻(NULL可)"
        int display_order "表示順"
        timestamp created_at "作成日時"
        timestamp updated_at "更新日時"
    }

    COMMENT {
        bigint comment_id PK "コメントID"
        bigint report_id FK "日報ID"
        bigint commenter_id FK "投稿者の営業ID"
        varchar target_type "PROBLEM / PLAN"
        text body "コメント本文"
        timestamp created_at "作成日時"
        timestamp updated_at "更新日時"
    }

    SESSION {
        varchar token_hash PK "トークンのハッシュ値"
        bigint sales_staff_id FK "営業ID"
        varchar csrf_token "CSRFトークン"
        timestamp last_accessed_at "最後の操作日時"
        timestamp created_at "作成日時"
    }
```

### 6.2 テーブルと制約

| テーブル | 説明 | 主な制約 |
|---|---|---|
| SALES_STAFF | 営業マスタ | `manager_id` は自テーブルを参照する。自分自身は指定できない |
| CUSTOMER | 顧客マスタ | `customer_code` は一意 |
| DAILY_REPORT | 日報 | (`sales_staff_id`, `report_date`) は一意 |
| VISIT_RECORD | 訪問記録 | `report_id`、`customer_id`、`content` は必須 |
| COMMENT | 上長コメント | `target_type` は `PROBLEM` か `PLAN`。投稿できるのは作成者の上長のみ（アプリ側で判定） |
| SESSION | ログインセッション | トークンはハッシュ値で保存する。最後の操作から30分で失効する |

## 7. 決定事項

| No | 項目 | 決定内容 |
|---|---|---|
| 1 | 閲覧とコメントの範囲 | 直属の上長のみ。さらに上の上長や管理者は対象外 |
| 2 | Problem・Plan | 日報ごとに各1つの自由記述欄 |
| 3 | 保存後の修正 | 本人は修正可。承認や差し戻しはない |
| 4 | 顧客の担当営業 | 決めない（全営業が全顧客を選択可） |
| 5 | コメントの編集・削除 | 投稿者のみ。日報を閲覧できなくなったら不可 |
| 6 | 訪問記録0件の日報 | 保存できる |
| 7 | 通知 | なし |
| 8 | 管理者の判定 | 営業マスタの管理者フラグ |
| 9 | ログイン方式 | メールアドレスとパスワード。利用者自身のパスワード変更画面はない |
| 10 | 下書きと提出 | 分けない。保存すると上長がすぐに閲覧できる |
| 11 | コメントへの返信 | なし |
| 12 | 非機能要件 | 5章のとおり |
| 13 | 異動で上長が変わったとき | 過去の日報も含め、現在の上長のみが閲覧・コメントできる。前の上長は閲覧できなくなる |
| 14 | 日報一覧の絞り込み条件 | 期間・営業・顧客 |

## 8. 未決事項

なし。
