# HTTP API

All endpoints are same-origin and use the session cookie. Responses are JSON unless noted. Errors use `{ "error": "message" }` with a 4xx or 5xx status.

Interactive pages mostly use server actions rather than this API; these routes exist for the client components and for health checks.

## `GET /api/health`

No auth. Reports database and AI status.

```json
{ "status": "ok", "database": "ok", "dialect": "sqlite", "ai": "offline", "aiModel": "llama3.2", "time": "2026-11-28T14:02:11.000Z" }
```

`status` is `degraded` when the database query fails. `ai` is `available` or `offline`.

## `GET /api/courses`

Public. Query parameters: `q` (text search over title and summary), `category` (category slug), `limit` (1-100, default 20).

```json
{ "courses": [ { "id": "...", "title": "...", "slug": "...", "summary": "...", "level": "beginner", "price_cents": 0, "category": "..." } ] }
```

Only published courses are returned.

## `POST /api/ai/assist`

Auth required. Body:

```json
{ "kind": "qa", "courseId": "uuid (optional)", "lessonId": "uuid (optional)", "prompt": "what is gradient descent?" }
```

`kind` is one of `explain`, `practice`, `summarize`, `qa`, `study_plan`, `gaps`, `explain_answer`, `feedback`. `prompt` is 2-4000 characters. When `courseId` is given, the user must be enrolled or able to manage the course, and the answer is grounded in that course's lesson text.

Success `200`:

```json
{ "output": "…", "model": "llama3.2", "remaining": 24 }
```

| Status | Meaning |
| --- | --- |
| 400 | Invalid body |
| 401 | Not logged in |
| 403 | Not enrolled in that course |
| 404 | Course not found |
| 429 | Daily AI quota for the user's plan is used up |
| 503 | The local model server is unreachable; nothing is generated |

## `POST /api/attempts/{attemptId}/submit`

Auth required, and the attempt must belong to the caller. Body:

```json
{ "answers": [ { "questionId": "uuid", "answer": "B" } ], "focusLossCount": 1 }
```

Objective questions are graded immediately. A quiz containing a short-answer question is stored as `submitted` for manual grading.

```json
{ "attemptId": "…", "score": 8, "maxScore": 10, "percentage": 80, "needsManualGrading": false, "passed": true, "results": [ … ] }
```

| Status | Meaning |
| --- | --- |
| 403 | The attempt belongs to another user |
| 404 | No such attempt |
| 409 | Attempt already submitted |

## `POST /api/uploads`

Auth required. `multipart/form-data` with a single `file` field. Allowed types: images, PDF, plain text, Word documents and MP4. Maximum 25 MB.

```json
{ "url": "/api/files/9f1c…-notes.pdf", "name": "notes.pdf", "size": 20481, "mime": "application/pdf" }
```

## `GET /api/files/{name}`

Auth required. Streams a stored upload with the right content type and supports range requests for video. Path traversal is blocked by taking only the basename.

## `GET /api/certificates/{code}/pdf`

Public, like the verification page. Returns `application/pdf` with an embedded Noto Sans (and Noto Sans Arabic for Arabic names) font. Returns 404 when the code is unknown, and 410 when the certificate has been revoked.

## Server actions

Everything else is a server action in `src/app/actions.ts`, grouped by area: `register`, `login`, `logout`, `requestPasswordReset`, `resetPassword`, `updateProfile`, `changePassword`, `enroll`, `completeLesson`, `toggleBookmark`, `startAttempt`, `submitAttempt`, `createCourse`, `updateCourse`, `publishCourse`, `createSection`, `createLesson`, `createQuiz`, `createQuestion`, `gradeSubmission`, `reviewAiDraft`, `submitPayment`, `verifyPayment`, `updateUserRole`, `updateSettings`, `fileReport`. Each one authenticates, authorises and validates on the server.
