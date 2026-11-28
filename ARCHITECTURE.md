# Architecture

## Shape of the app

EDUVERSE is a single Next.js application. Pages are React Server Components that read from the database directly; interactive pieces (quiz player, AI panel, uploads, forms) are client components that call server actions or the HTTP API. There is no separate backend process to deploy.

```
Browser
  ├─ server components ──> src/lib/* ──> database
  ├─ server actions   ──> src/lib/* ──> database
  └─ /api/*           ──> src/lib/* ──> database / filesystem / Ollama
```

## Data model

24 tables in `db/schema.sql`, written in portable SQL (no SQLite-only or Postgres-only syntax in the hot path):

| Group | Tables |
| --- | --- |
| Identity | `users`, `sessions`, `institutions` |
| Catalogue | `categories`, `courses`, `sections`, `lessons` |
| Learning | `enrollments`, `lesson_progress` |
| Assessment | `quizzes`, `questions`, `quiz_attempts`, `quiz_answers` |
| Work | `assignments`, `submissions` |
| Proof | `certificates` |
| Commerce | `plans`, `subscriptions`, `payments` |
| Communication | `announcements`, `notifications` |
| AI | `ai_generations`, `ai_usage` |
| Governance | `audit_logs`, `reports`, `settings` |

IDs are UUID strings generated in application code, so both engines behave the same. Timestamps are ISO-8601 text. Booleans are integers in SQLite and booleans in Postgres; `src/lib/db.ts` normalises reads.

`src/lib/db.ts` picks the driver from `DATABASE_URL` (a `postgres://` URL means `pg`, anything else is a SQLite path), converts `?` placeholders to `$1..$n` for Postgres, and exposes `q`, `q1`, `count`, `dialect`.

## Request flow for a typical action

1. The form posts to a server action in `src/app/actions.ts` (or a route handler under `src/app/api`).
2. `getCurrentUser()` reads the session cookie, hashes it, looks up `sessions`, checks expiry, and returns the user row or `null`.
3. The action validates input with a Zod schema from `src/lib/schemas.ts`.
4. The action re-checks record-level permission. Example: editing a course requires `canManageCourse(user, course)`, which allows the owning instructor, the institution admin of that institution, and super admins. Being logged in is never enough.
5. The write runs inside the database layer; audit-worthy actions call `audit()`.
6. The action calls `revalidatePath` for the affected pages and redirects with a result message.

## Progress, completion and certificates

Progress is never stored as a percentage. It is derived:

- `lesson_progress` rows exist only when a lesson was actually completed.
- Course progress = completed lessons / total published lessons.
- A quiz counts as passed only when a graded attempt reaches the quiz's `pass_score`.
- `syncCompletion(userId, courseId)` recomputes, and when every lesson is complete and every quiz is passed, inserts the certificate row with a random code. It is idempotent: one certificate per user per course.

Certificates therefore cannot be granted by hand from the UI, and cannot exist without the underlying records. Verification at `/verify/<code>` reads the row and shows the learner, course, issue date and status.

## Assessment engine

- Question types: multiple choice (one correct option), true/false, short answer.
- The correct answer never reaches the browser during an attempt. `GET` for a quiz page selects question text and options only.
- `src/lib/grading.ts` is pure and unit-tested: MCQ and true/false are graded by normalised comparison; short answer is always flagged for manual grading, never auto-marked.
- An attempt is created server-side with `started_at` and `expires_at`. Submitting after `expires_at` is rejected; a stale attempt is closed on the next visit.
- One open attempt per quiz per user; `max_attempts` is enforced at creation.
- `focus_loss_count` is stored with the attempt as an integrity signal for the instructor. It is not a verdict, and no keystrokes, camera or screen capture are used.

## AI assistant

`src/lib/ai.ts` is the only place that talks to a model.

- Provider: Ollama over HTTP (`/api/chat`, `/api/tags`). No SDK, no API key.
- Grounding: `retrieveCourseContext()` splits the course's lesson text into lesson-sized chunks, scores them by term overlap with the student's question, and injects the top matches into the system prompt. The assistant is told to answer from that context and to say when the context does not contain the answer.
- Modes: `explain`, `qa`, `summarize`, `practice`, `study_plan`, `gaps`, `explain_answer`, `feedback`. Each has its own system prompt; `study_plan` and `gaps` are grounded in the student's real enrolment, completion and attempt rows, not invented.
- Quotas: `ai_usage` counts per user per day; the limit comes from the user's plan (`plans.ai_quota`). Over quota returns 429 with the reset time.
- Failure: if the model server is unreachable, `AiUnavailableError` becomes HTTP 503 with a message telling the user to start Ollama. No fallback answer is fabricated, and no quota is consumed.
- Every generation is stored in `ai_generations` with model, kind and status, so instructors can review AI-drafted content before it is used.

## Security model

| Concern | Handling |
| --- | --- |
| Passwords | bcrypt, cost 11. Never logged, never selected into a page. |
| Sessions | 32-byte random token; only its SHA-256 hash is stored. Cookie is HTTP-only, SameSite=Lax, Secure when `APP_URL` is https. Expiry checked on every request. |
| Password change | Deletes all other sessions for that user. |
| Authorisation | Every action checks role and record ownership server-side. Route handlers repeat the check; they do not trust the UI. |
| CSRF | Mutations go through server actions (origin-checked) or same-origin fetch with the session cookie; no cross-site form posts are accepted. |
| Login abuse | Per-email attempt counter with a lockout window, plus audit entries. |
| Uploads | MIME allow-list, 25 MB cap, random filename, stored outside `public/`, served through an authenticated route with a range-capable reader. |
| SQL | Parameterised queries everywhere; the Postgres rewrite only changes placeholder syntax. |
| XSS | React escapes by default; no `dangerouslySetInnerHTML` in the codebase. |
| Secrets | Server-only environment variables. No `NEXT_PUBLIC_*` variable is used. |
| Audit | Role changes, payments, course publishing, grading, AI use and settings changes are recorded with actor, action, target and hashed IP. |

Known limits, stated plainly: there is no email verification, no two-factor authentication, and no malware scanning of uploads. Manual payments are verified by an administrator; the platform never touches card data.

## Frontend

- Tailwind with a small set of component classes (`.card`, `.btn`, `.input`, `.badge`) defined once in `globals.css`.
- Dark, high-contrast interface; responsive down to phone width; keyboard-usable forms; visible focus states.
- Charts come from Recharts and read real aggregates; an empty dataset shows an empty state, not a placeholder curve.
- Arabic text is handled in the UI (RTL-aware rendering where names appear) and in the certificate PDF, where the text is shaped with `arabic-reshaper` and rendered with an embedded Noto Sans Arabic font.
