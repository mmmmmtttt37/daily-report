# 営業日報システム

営業担当者が日々の訪問内容を報告し、上長がコメントで支援するWebアプリケーションです。

> [!NOTE]
> 開発中です。認証のAPI（ログイン、ログアウト、利用者の取得）まで実装しています。画面と、ほかのAPIはまだありません。

## できること（予定）

- 営業は、訪問した顧客と訪問内容（1日に複数行）、課題・相談（Problem）、明日やること（Plan）を日報にします。
- 直属の上長は、ProblemとPlanにコメントします。
- 管理者は、顧客マスタと営業マスタを管理します。

## 技術スタック

| 区分 | 採用 |
|---|---|
| 言語・フレームワーク | TypeScript、Next.js |
| データベース | SQLite |
| ORM | Prisma 7 |
| UI | Tailwind CSS、shadcn/ui（未導入） |
| テスト | Vitest、Playwright（未導入） |

## 開発の始め方

### 必要なもの

- Git
- Node.js 26系（`.nvmrc` を参照）と npm

### セットアップ

```bash
git clone https://github.com/mmmmmtttt37/daily-report.git
cd daily-report
npm ci
cp .env.example .env
npm run db:migrate
npm run dev
```

Windows の PowerShell でも、同じコマンドを使えます。

ログインを試すには、`.env` の `SEED_ADMIN_PASSWORD` に8文字以上のパスワードを書いてから、`npm run db:seed` で開発用の管理者を登録します。

起動したら、ブラウザで <http://localhost:3000> を開きます。今は Next.js の初期画面が表示されます。

## コマンド

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバーを起動する |
| `npm run build` | 本番用にビルドする |
| `npm start` | ビルドしたアプリを起動する |
| `npm test` / `npm run test:watch` | テストを一度だけ実行する／変更を監視して実行する |
| `npm run lint` / `npm run lint:fix` | ESLintで確認する／自動で直す |
| `npm run format` / `npm run format:check` | Prettierで整形する／整形されているか確認する |
| `npm run typecheck` | 型を確認する |
| `npm run db:migrate` | スキーマの変更をマイグレーションにしてDBに反映する |
| `npm run db:generate` | Prisma Clientを生成する |
| `npm run db:seed` | 開発用の管理者を登録する |

## 開発の進め方

1. 作業用のブランチを作ります。`main` へは直接 push できません。
2. コミットします。コミット時に、ESLint、Prettier、型チェックが自動で実行されます。
3. push して、プルリクエストを作ります。
4. CI が通ったら、マージします。

このリポジトリは公開されています。実在の顧客や社員の情報、パスワードなどの秘密情報は、コミットしないでください。

## ドキュメント

仕様を変えるときは、要件定義書を先に直し、次にほかの文書を同じ内容に直します。

| 文書 | 内容 |
|---|---|
| [要件定義書](doc/requirements.md) | 要件、業務ルール、ER図 |
| [画面設計書](doc/SCREEN_DESIGN.md) | 画面一覧、画面遷移、入力チェック |
| [API仕様書](doc/API_SCHEME.md) | APIの一覧、リクエストとレスポンス |
| [テスト仕様書](doc/TEST_DEFINITION.md) | テストケースとテストデータ |
