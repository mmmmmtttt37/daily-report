# 営業日報システム

営業担当者が、訪問した顧客と訪問内容、課題・相談（Problem）、明日やること（Plan）を日報として報告し、直属の上長がコメントするWebアプリケーション。利用者は最大100人。

認証のAPIまで実装している。画面と、ほかのAPIはまだない。画面のテスト（Playwright）は未設定で、設定したらコマンドをここに追記する。

## コマンド

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバーを起動する |
| `npm run build` | 本番用にビルドする |
| `npm run lint` / `npm run lint:fix` | ESLintで確認する／自動で直す |
| `npm run format` / `npm run format:check` | Prettierで整形する／整形されているか確認する |
| `npm run typecheck` | 型を確認する |
| `npm test` / `npm run test:watch` | Vitestを一度だけ実行する／変更を監視して実行する |
| `npm run db:migrate` | スキーマの変更をマイグレーションにしてDBに反映する |
| `npm run db:generate` | Prisma Clientを生成する（`npm install` のときも自動で実行） |
| `npm run db:seed` | 開発用の管理者を登録する（`.env` の `SEED_ADMIN_PASSWORD` を使う） |

- ESLintは9系を使う。Next.jsのルールに含まれる `eslint-plugin-react` が10系に未対応のため。対応したら上げる。
- 初回は `.env.example` を `.env` にコピーしてから `npm run db:migrate` を実行する。
- Prismaは7系を使う（8系はリリース候補版のため）。`npm install prisma` だけだと8系が入るので、バージョンを指定する。
- 整形はPrettierに任せる。Markdownは整形しない。
- CI（`.github/workflows/ci.yml`）が、`main` への push とプルリクエストで、lint、整形、テスト、スキーマとマイグレーション、ビルド、型を確認する。
- `main` は保護されていて、直接 push できない。作業用のブランチを作り、プルリクエストを出して、CI（`check`）が通ってからマージする。ブランチは最新の `main` を取り込んだ状態にする。
- コミット時に、husky のフック（`.husky/pre-commit`）が、対象ファイルの ESLint と Prettier、全体の型チェックを実行する。ESLint は警告があってもコミットを止める。`--no-verify` で飛ばさない。

## 技術スタック

| 区分 | 採用 |
|---|---|
| 言語・フレームワーク | TypeScript、Next.js（画面とAPIを1つのプロジェクトで作る。APIは `/api/v1`） |
| データベース | SQLite（同時書き込みに備えてWALモードにする） |
| ORM | Prisma |
| UI | Tailwind CSS、shadcn/ui |
| 認証 | 自前実装。セッションをDBで管理し、パスワードはargon2でハッシュ化する |
| テスト | Vitest（APIと単体）、Playwright（画面）。`doc/TEST_DEFINITION.md` のケースIDをテスト名に付ける |
| 動かす場所 | 未定（当面はローカルで開発する） |

- 動かす場所を決めるときは、SQLiteが使えるかを先に確認する（ファイルを保存できない環境では使えない）。使えない場合は、PrismaでPostgreSQLなどに切り替える。
- 性能テスト（`TC-NF-06`、`TC-NF-08`）で、SQLiteが100人の同時利用に耐えるかを確認する。

## APIの作り方

- Route Handlerは `route()`（`src/lib/api/errors.ts`）で包み、エラーは `ApiError` を投げる。
- 本文の入力チェックは `readBody()`（`src/lib/api/body.ts`）とzodで行う。
- ログインが必要なAPIは、最初に `requireSession()`（`src/lib/auth/session.ts`）を呼ぶ。CSRFの確認と30分の失効も、ここで行う。
- DBは `getDb()`（`src/lib/db.ts`）で取得する。テストは、ファイルごとに空のDBが用意される（`src/test/setup-db.ts`）。
- APIのテストは、`src/test/api.ts` の `request()`、`loginAs()`、`params()`、`fixedNow()` を使う。`loginAs()` は、パスワードを `TEST_PASSWORD` でハッシュ化した営業でログインする。
- テストデータ（`doc/TEST_DEFINITION.md` 2章）は `src/test/fixtures.ts` の `seedTestData()`。データを変えるテストは、`beforeEach` で `resetData()` を呼んでから作り直す。

## 仕様の場所

仕様の正は `doc/` の文書。実装の前に、関係する文書を読むこと。

| 文書 | 内容 |
|---|---|
| `doc/requirements.md` | 要件定義、業務ルール、ER図、決定事項 |
| `doc/SCREEN_DESIGN.md` | 画面一覧、画面遷移、各画面の項目と入力チェック |
| `doc/API_SCHEME.md` | APIの一覧、リクエストとレスポンス、エラー |
| `doc/TEST_DEFINITION.md` | テストケース（ID付き）、テストデータ |

仕様を変えるときは、`requirements.md` を先に直し、次に画面設計書、API仕様書、テスト仕様書を、同じ内容に直す。

## 実装で守ること

- 日報は、営業1人につき1日1件（`sales_staff_id` と `report_date` は一意）。
- 下書きと提出の区別はない。保存すると直属の上長がすぐに閲覧できる。
- 日報を閲覧・コメントできるのは、作成者本人と現在の直属の上長だけ。管理者でも他人の日報は閲覧できない。権限は、必ずサーバー側で確認する。
- コメントは、Problem・Planのそれぞれ（`target_type`）に付ける。編集・削除は投稿者本人のみで、日報を閲覧できなくなったら不可。
- 顧客と営業は削除せず、無効化する。無効な顧客は、新しい訪問記録では選べない。
- 認証はメールアドレスとパスワード（Cookie）。セッションは、最後の操作から30分で失効する。
- 日付の判定（当日、未来日）は日本時間で行う。
- 仕様にない入力エラーは、`422` を返す。
