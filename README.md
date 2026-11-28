# EDUVERSE

A complete, working learning management system: courses, lessons, assessments, verifiable certificates, instructor and administrator dashboards, and an AI study assistant that runs on a local model.

Built with Next.js, TypeScript, Tailwind CSS, SQLite or PostgreSQL, and Ollama. No paid service is required to run it.

**بالعربي:** EDUVERSE منصة تعليم كاملة: كورسات ودروس واختبارات وشهادات يمكن التحقق منها، ولوحة للمدرّس ولوحة للإدارة، ومساعد ذكاء اصطناعي يعمل على موديل محلي بدون أي API مدفوع. قاعدة البيانات SQLite محليًا أو PostgreSQL، وكل شيء مجاني.

---

## What is implemented

| Area | What works |
| --- | --- |
| Accounts | Registration, login, logout, password reset, profile editing, password change, server-side sessions, four roles |
| Courses | Sections, lessons, written content, video (upload or YouTube), attachments, free previews, drafts and publishing |
| Learning | Enrolment, lesson completion, bookmarks, progress, continue-where-you-left-off |
| Assessment | Multiple choice, true/false and short answer questions, timed attempts, randomised order, attempt limits, automatic objective grading, manual grading with feedback |
| Integrity | Server-side timer, one open attempt at a time, focus-loss counter stored with the attempt (no keystrokes, camera or screen capture) |
| Certificates | Issued automatically after every lesson is complete and every quiz is passed, unique code, public verification page, PDF with Arabic and Latin name support |
| AI assistant | Explain, ask-the-course, summarise, practice questions, study plan, learning-gap analysis, answer explanations, all grounded in the course text, with an explicit offline state |
| Instructor | Course builder, question banks, assignments, announcements, student progress, grading queue, AI draft review |
| Administration | Users and roles, courses, categories, plans, manual payments and verification, reports, audit log, platform analytics, owner payment settings |
| Money | Plan records, manual transfer submissions, admin verification, invoices numbers, revenue reporting. No card data is ever collected or stored |

Seeded demo content: 3 courses, 15 lessons, 3 quizzes, 3 assignments, 5 categories and 3 plans. Seeded accounts are for demonstration only; every number on the dashboards comes from real activity.

## Live demo mode (serverless)

The hosted demo runs with `EDUVERSE_DEMO=1`. It starts from the bundled sample database (`demo/eduverse-demo.db`) and keeps it in the temporary directory, because a serverless host has no persistent disk.

What works in the live demo:

- Every page, all four roles, login with the demo accounts below
- Course browsing, enrolment, lesson completion, quiz attempts and grading
- Certificate issue, public verification page and PDF download
- The full instructor and admin dashboards, with real aggregates over the demo data

What does not carry over in the live demo:

- Data resets when the server restarts. Register a new account freely; it just will not survive.
- File uploads land in the temporary directory and disappear on restart. Lesson video by URL works.
- The AI assistant reports itself offline, because there is no local model on the host. It works fully when you run the app with Ollama.

Demo accounts, password `Demo#2026` (public on purpose; never use this build with real data):

| Role | Email |
| --- | --- |
| Super admin | `hmada12hoka@gmail.com` |
| Super admin | `admin@eduverse.local` |
| Instructor | `sara@eduverse.local` |
| Student | `student@eduverse.local` |

For a real deployment with persistence, use Docker or a small server: see [DEPLOYMENT.md](DEPLOYMENT.md).

## Quick start (5 minutes, no accounts, no card)

```bash
npm install
cp .env.example .env
npm run setup      # create the SQLite database and seed sample content
npm run dev        # http://localhost:3000
```

Seeded accounts (password `Eduverse#2026` unless you changed `SEED_PASSWORD`):

| Role | Email |
| --- | --- |
| Super admin (owner) | `hmada12hoka@gmail.com` |
| Super admin (demo) | `admin@eduverse.local` |
| Instructor | `sara@eduverse.local` |
| Instructor | `omar@eduverse.local` |
| Student | `student@eduverse.local` |
| Student | `student2@eduverse.local` |
| Institution admin | `dean@eduverse.local` |

Change these passwords before exposing the app to anyone.

### Turning on the AI assistant

The assistant talks to [Ollama](https://ollama.com) on your own machine. It is optional; the rest of the platform works without it.

```bash
ollama serve
ollama pull llama3.2
```

Then set `OLLAMA_BASE_URL` and `OLLAMA_MODEL` in `.env`. The admin settings page shows whether the model is reachable. When it is not, the assistant returns a clear error instead of inventing an answer.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Unit tests (grading, certificates, utilities) |
| `npm run typecheck` | TypeScript check |
| `npm run db:init` | Apply `db/schema.sql` to the configured database |
| `npm run db:seed` | Insert sample content (safe to re-run; it skips existing rows) |
| `npm run setup` | `db:init` + `db:seed` |

## Project structure

```
db/schema.sql            Portable schema (SQLite and PostgreSQL)
scripts/migrate.ts       Applies the schema
scripts/seed.ts          Sample users, courses, quizzes, plans
scripts/smoke.ts         End-to-end HTTP smoke test against a running server
src/lib/                 Database, auth, AI, grading, certificates, storage, course rules
src/app/                 Routes: public, dashboard, learn, instructor, admin, api
src/components/          UI primitives and interactive clients (quiz player, AI panel, uploads)
tests/                   Vitest unit tests
```

## Documentation

- [LOCAL_SETUP.md](LOCAL_SETUP.md) - install, run, PostgreSQL, Ollama, backups
- [FREE_SERVICES.md](FREE_SERVICES.md) - every dependency and service with pricing, limits and licence
- [DEPLOYMENT.md](DEPLOYMENT.md) - Vercel, Docker and a plain VPS, plus what does not work on serverless
- [ARCHITECTURE.md](ARCHITECTURE.md) - data model, request flow, security model, AI design
- [API.md](API.md) - the HTTP API
- [AUDIT.md](AUDIT.md) - the mandatory zero-cost audit and its results

## Security notes

- Passwords are hashed with bcrypt (cost 11). They are never logged or returned.
- Sessions are random tokens stored hashed in the database, sent as HTTP-only, SameSite=Lax cookies. Changing a password invalidates every session.
- Every mutation re-checks the session and the record-level permission on the server. Roles alone are not trusted.
- Login is rate limited per email; sensitive actions are written to the audit log with hashed IPs.
- Uploads are type-checked and size-limited, stored outside the public folder, and served through an authenticated route.
- No secrets are sent to the browser. Only `NEXT_PUBLIC_*` variables would be, and none are used.

## Licence

MIT. Copyright (c) 2026 Ahmed Essam. Bundled Noto fonts are under the SIL Open Font License; see [NOTICE](NOTICE).
