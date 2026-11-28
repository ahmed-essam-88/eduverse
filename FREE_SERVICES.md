# Free services, dependencies and their real limits

Every external dependency is listed here with what it costs, whether it needs a card, what happens when a quota runs out, and what to use instead. Nothing in EDUVERSE requires a paid account.

## Runtime dependencies (installed by npm, all open source)

| Package | Why it is used | Licence | Cost | Card needed |
| --- | --- | --- | --- | --- |
| `next` | App Router, server rendering, routing, build | MIT | Free | No |
| `react`, `react-dom` | UI runtime | MIT | Free | No |
| `tailwindcss`, `postcss`, `autoprefixer` | Styling | MIT | Free | No |
| `lucide-react` | Icons | ISC | Free | No |
| `recharts` | Dashboard charts | MIT | Free | No |
| `zod` | Input validation | MIT | Free | No |
| `bcryptjs` | Password hashing (pure JavaScript, no native build) | MIT | Free | No |
| `better-sqlite3` | SQLite driver for local and small deployments | MIT | Free | No |
| `pg` | PostgreSQL driver | MIT | Free | No |
| `pdf-lib` + `@pdf-lib/fontkit` | Certificate PDF generation and font embedding | MIT | Free | No |
| `arabic-reshaper` | Arabic shaping for PDF text | MIT | Free | No |
| `tsx` | Runs the TypeScript migration and seed scripts | MIT | Free | No |
| `vitest` | Unit tests | MIT | Free | No |
| Noto Sans, Noto Sans Arabic | Embedded in certificate PDFs | SIL OFL 1.1 | Free | No |

## Services that are optional

### Ollama (local AI) - the only external service the app talks to

- **Cost:** free, open source.
- **Card:** none.
- **Where it runs:** on your machine or server, default `http://127.0.0.1:11434`.
- **Limits:** your hardware. A 3B-8B model needs roughly 4-8 GB of RAM; CPU-only inference is slower but works.
- **When it is down:** AI endpoints return HTTP 503 with an explanation. Nothing else breaks and no fake answer is produced.
- **Replacement:** any OpenAI-compatible local server can be adapted in `src/lib/ai.ts` (one function). Paid APIs are deliberately not used.

### PostgreSQL (optional database)

- **Cost:** free if self-hosted (Docker image `postgres:16-alpine`) or on a free tier.
- **Free tiers without a card:** Neon and Supabase both offer free Postgres projects without payment details at the time of writing. Their limits change; check the provider's pricing page before relying on one.
- **If a free tier expires:** the app stops being able to connect. Your data stays in the provider's export; `pg_dump` works normally.
- **Default:** SQLite. No account, no network, no expiry.

### Vercel (hosting)

- **Plan used:** Hobby, free, no card required.
- **Important:** Vercel's Hobby plan is **for non-commercial use only**. Commercial use requires a paid plan. This is Vercel's rule, not a limitation of this code.
- **Limits:** serverless functions, no persistent disk. SQLite cannot persist there, so a Vercel deployment must use an external Postgres (for example a free Neon database) or accept a read-only demo that resets.
- **Free alternative:** run the Docker image on any machine you already own, or on a free-tier VM.

### Email (not configured by default)

- Password reset generates a token and writes the link to the server log. No email provider is required.
- To send real email, set `SMTP_*` and add a mailer; free tiers exist but all of them can change their limits. Nothing in the app depends on it.

## Things deliberately not used

- Firebase, Firestore, Supabase paid features, paid authentication services.
- OpenAI, Anthropic, Gemini or any billed AI API.
- Paid map, storage, analytics or email services.
- Any service that requires entering a bank card to start a "free" trial.

`AUDIT.md` records the source search that verifies this.

## Outbound network requests made by the code

1. `POST {OLLAMA_BASE_URL}/api/chat` and `GET {OLLAMA_BASE_URL}/api/tags` - the local model.
2. `https://www.youtube-nocookie.com/embed/...` - only if an instructor pastes a YouTube link into a lesson. It is rendered as an iframe in the student's browser, not fetched by the server.
3. Nothing else. There is no analytics, no telemetry, no CDN font request, no third-party script.

Uploaded files stay on your disk. Certificate PDFs are generated on your server.
