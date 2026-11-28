# Zero-cost audit

The build requirement was: no paid service, no card, no fake results. This file records how that was checked, so the claim can be re-verified rather than taken on trust.

## 1. Dependency audit

`package.json` contains 25 direct dependencies. All are open source under MIT, ISC or Apache-2.0, all install from the public npm registry, and none of them bills per request. The full list with licences and limits is in [FREE_SERVICES.md](FREE_SERVICES.md).

## 2. Source search for paid providers

Run from the repository root:

```bash
rg -in "openai|anthropic|gemini|firebase|firestore|supabase|stripe|twilio|sendgrid|auth0|clerk" src package.json
```

Result at build time: one hit, and it is marketing copy on the landing page that states the opposite ("No Firebase, no paid AI APIs, no card required"). No SDK, key or endpoint for a paid provider exists in the code.

## 3. Outbound network calls in the code

```bash
rg -n "fetch\(|https?://" src
```

Three kinds of hit, all accounted for:

1. `src/lib/ai.ts` - `GET /api/tags` and `POST /api/chat` against `OLLAMA_BASE_URL`, default `127.0.0.1:11434`. A local model, no key, no billing.
2. `src/app/learn/[courseId]/page.tsx` - `https://www.youtube-nocookie.com/embed/<id>`, only when an instructor saves a YouTube link on a lesson. Rendered as a browser iframe; the server never calls YouTube.
3. Internal fetches to the app's own `/api/*` routes from client components.

No analytics, no telemetry, no third-party script, no CDN font request (fonts are self-hosted and used only for PDF generation).

## 4. Card requirement

Nothing in the setup path asks for a card: `npm install`, SQLite, the seed script and Ollama are all local. The only place a card could ever be requested is a hosting provider, and both documented free routes (Docker on your own machine, Vercel Hobby) work without one. Hosted Postgres free tiers from Neon and Supabase do not require a card at the time of writing; their terms can change and are the user's decision, not a hidden dependency of this code.

## 5. No fake data

- Dashboards aggregate real rows. A new account sees zeros and empty states.
- Progress is derived from `lesson_progress`; certificates are issued only when every lesson is complete and every quiz is passed.
- Grading is computed from stored answers. Short-answer questions are never auto-marked; they wait for a human.
- The AI assistant returns HTTP 503 when the model is offline instead of inventing an answer.
- Seeded demo content is clearly labelled as sample content in the seed script and in the README.

## 6. Verification performed

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npx vitest run` | 16 tests passed |
| Type check | `npm run typecheck` | No errors |
| Production build | `npm run build` | Compiled successfully |
| End-to-end smoke | `npm run smoke` against `npm start` | 21 checks passed: pages, login, grading, certificate issue, public verification, PDF, AI offline handling |
| Certificate PDF | Opened the generated PDF | Latin and Arabic names render correctly |
