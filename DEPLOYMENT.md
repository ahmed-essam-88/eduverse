# Deployment

## The short version

| Target | Database | Persistent uploads | AI assistant | Cost |
| --- | --- | --- | --- | --- |
| Your computer | SQLite | Yes | Local Ollama | Free |
| Docker on a VPS or home machine | SQLite or Postgres | Yes | Ollama on the same host | Free (you own the machine) |
| Vercel Hobby | External Postgres required | No (use external storage) | Needs a reachable Ollama URL | Free plan, non-commercial only |

EDUVERSE ships a demo mode for exactly this case: `EDUVERSE_DEMO=1` starts from the bundled `demo/eduverse-demo.db` in `/tmp`, so the live site is fully clickable but resets on restart. It is labelled on every page.

**Be clear about the trade-off:** a stateful app like this one (a SQL database plus uploaded files) does not run fully on a free serverless host. Vercel's filesystem is read-only and per-invocation, so SQLite writes and uploads are lost. On Vercel you must point `DATABASE_URL` at a hosted Postgres and keep uploads elsewhere, or accept a demo that resets.

## Option A: Docker (recommended for a real deployment)

```bash
cp .env.example .env       # set APP_URL, SESSION_SECRET, OWNER_EMAIL
docker compose up -d --build
```

`docker-compose.yml` runs the app and keeps `data/` on a named volume, so the database and uploads survive restarts and rebuilds. The app listens on port 3000.

To add the AI assistant, install Ollama on the host and set `OLLAMA_BASE_URL=http://host.docker.internal:11434` (Docker Desktop) or the host's LAN address on Linux.

## Option B: Plain Node.js on a VPS

```bash
npm ci
npm run build
NODE_ENV=production PORT=3000 npm start
```

Put nginx or Caddy in front for TLS. Set `APP_URL=https://your-domain` so reset links and certificate URLs are correct. Run it under `systemd` or `pm2` so it restarts on reboot.

## Option C: Vercel (free Hobby plan)

Vercel's Hobby plan is free and needs no card. Two things must be true first:

1. **Database.** Create a free Postgres database (Neon and Supabase both offer one without a card at the time of writing; check their current terms). Set `DATABASE_URL` to its connection string in the Vercel project settings, then run `npm run db:init && npm run db:seed` once from your machine against that database.
2. **Uploads.** Serverless functions cannot keep files. Either leave uploads disabled and use external video links for lessons, or point `UPLOAD_DIR` at a mounted volume (not available on Hobby). Lesson video by YouTube or external URL works without any storage.

Then:

```bash
npm i -g vercel
vercel            # links the project
vercel --prod     # deploys
```

Add environment variables in the Vercel dashboard: `DATABASE_URL`, `APP_URL`, `SESSION_SECRET`, `OWNER_EMAIL`, and optionally `OLLAMA_BASE_URL`.

**Licence note:** Vercel's Hobby plan is for personal, non-commercial use. If EDUVERSE is used to sell courses, Vercel's terms require a paid plan. This is a Vercel policy, not a code limitation. The honest free option for commercial use is Option A or B on a machine you already have.

## Health check

`GET /api/health` returns the database status, the dialect and whether the AI model is reachable. Use it for uptime monitoring:

```json
{ "status": "ok", "database": "ok", "dialect": "sqlite", "ai": "offline", "aiModel": "llama3.2" }
```

## Before going live

1. Change every seeded password, or delete the demo accounts.
2. Set a strong `SESSION_SECRET`.
3. Set `APP_URL` to the real https URL.
4. Confirm `OWNER_EMAIL` is the owner's real address; that account becomes super admin.
5. Turn off demo mode in admin settings if it was on.
6. Take a first backup.
