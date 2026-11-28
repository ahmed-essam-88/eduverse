# Local setup

Everything here is free and needs no account or card. Tested on Node.js 20 and 22.

## 1. Requirements

- Node.js 20 or newer (`node -v`)
- npm 10 or newer
- Optional: Docker (for PostgreSQL) and Ollama (for the AI assistant)

## 2. Install and run

```bash
git clone <your-repo-url> eduverse
cd eduverse
npm install
cp .env.example .env
npm run setup
npm run dev
```

Open http://localhost:3000. The first `npm run setup` creates `data/eduverse.db` and seeds sample content.

If `better-sqlite3` fails to install on Windows, install the Visual Studio C++ build tools, or switch to PostgreSQL (section 4).

## 3. Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `APP_URL` | `http://localhost:3000` | Public base URL. Used in reset links, certificate URLs and the PDF footer. Set this correctly in production. |
| `DATABASE_URL` | `./data/eduverse.db` | SQLite file path, or a `postgres://` URL to use PostgreSQL. |
| `SESSION_SECRET` | generated | Extra entropy for session tokens. Set a long random value in production. |
| `SEED_PASSWORD` | `Eduverse#2026` | Password for every seeded demo account. Change it before running `db:seed` on a real deployment. |
| `OWNER_EMAIL` | `hmada12hoka@gmail.com` | Any account registering with this email becomes a super admin. Keep it in sync with the real owner. |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Local model server. |
| `OLLAMA_MODEL` | `llama3.2` | Model name, as shown by `ollama list`. |
| `UPLOAD_DIR` | `./storage/uploads` | Where uploaded files are written. |
| `SMTP_*` | empty | Only needed if you add an email sender. The app works without it. |

## 4. Using PostgreSQL instead of SQLite

```bash
docker run -d --name eduverse-pg -e POSTGRES_PASSWORD=eduverse -e POSTGRES_DB=eduverse -p 5432:5432 postgres:16-alpine
```

Then in `.env`:

```
DATABASE_URL=postgres://postgres:eduverse@127.0.0.1:5432/eduverse
```

Run `npm run setup` again. The schema and the seed script are written to work on both engines; the database layer rewrites `?` placeholders to `$1, $2` for PostgreSQL and normalises booleans and timestamps.

## 5. The AI assistant

```bash
ollama serve            # terminal 1
ollama pull llama3.2    # once, about 2 GB
```

Keep the default `OLLAMA_BASE_URL` if Ollama runs on the same machine. Check the status at http://localhost:3000/api/health or on the admin settings page.

When Ollama is not running, the assistant shows: "The AI assistant is offline. Start Ollama and pull a model..." No answer is invented and no quota is consumed.

To use a different local model, set `OLLAMA_MODEL=qwen2.5:7b` (or any model you have pulled).

## 6. Tests

```bash
npm test                      # unit tests: grading, certificates, utilities
npm run typecheck             # TypeScript
npm run build                 # production build
npm run smoke                 # end-to-end HTTP test; needs a server on PORT 3100
```

`npm run smoke` starts nothing by itself. Run it against a live server:

```bash
PORT=3100 npm start &
npm run smoke
```

## 7. Backups

SQLite: stop the app, copy `data/eduverse.db` and `data/uploads/`. That is a complete backup.

PostgreSQL:

```bash
pg_dump "$DATABASE_URL" > eduverse-$(date +%F).sql
```

Restore with `psql "$DATABASE_URL" < eduverse-2026-11-28.sql`.

## 8. Common problems

| Symptom | Cause | Fix |
| --- | --- | --- |
| `SQLITE_CANTOPEN` | `data/` missing | `mkdir -p data` then `npm run setup` |
| Login says invalid after seeding | You changed `SEED_PASSWORD` after seeding | Re-seed, or reset the password from the dashboard |
| AI returns 503 | Ollama not running or model not pulled | `ollama serve`, `ollama pull llama3.2` |
| Certificate PDF shows empty Arabic | Font files missing | Confirm `public/fonts/NotoSansArabic-Regular.ttf` exists |
| Uploads fail with 413 | Reverse proxy body limit | Raise `client_max_body_size` in nginx |
