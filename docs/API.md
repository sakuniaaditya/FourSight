# API Reference

Base URL: `/api`. JSON in and out. An OpenAPI 3 document is served at `GET /api/docs`.

**Authentication:** `Authorization: Bearer <token>` (a local JWT or a Cognito ID token).

**Errors:** `{ "error": { "code", "message", "details?" }, "requestId" }`. Status codes:

| Status | Meaning |
|---|---|
| 400 | Validation failed |
| 401 | Not authenticated |
| 403 | Role not permitted |
| 404 | Not found, including another tenant's resources |
| 409 | Conflict |
| 413 | Upload too large |
| 415 | Unsupported file type |
| 429 | Rate limited |

**Pagination:** `?page=1&pageSize=20` returns `{ items, page, pageSize, total, totalPages }`.

## Auth

| Method | Path | Body |
|---|---|---|
| POST | `/auth/register` | `{ name, email, password }` (password ≥ 10 chars, letters + digits) |
| POST | `/auth/confirm` | `{ email, code }` (Cognito mode) |
| POST | `/auth/login` | `{ email, password }` → `{ token, user }` |
| POST | `/auth/demo` | `{ persona }`, local mode only |
| GET | `/auth/me` | → `{ user, organizations[{ id, role, permissions[] }], mode, aiProvider }` |

## Organization (`/orgs/:orgId`)

| Method | Path | Permission |
|---|---|---|
| POST | `/orgs` | authenticated; the creator becomes President |
| GET / PATCH | `/` | org:read / org:manage |
| GET / POST | `/members` | members:read / members:manage (`{ email, role, leadershipStatus }`) |
| PATCH / DELETE | `/members/:userId` | members:manage (executive roles: President only) |
| GET / POST | `/transitions` | members:read / transitions:manage |
| POST | `/transitions/:id/complete` | transitions:manage |
| GET | `/audit?action=` | audit:read |

## Documents

| Method | Path | Notes |
|---|---|---|
| GET | `/documents?q&category&visibility&page` | only documents visible to the caller |
| POST | `/documents` | multipart: `file` (pdf, txt, md, csv; ≤ 10 MB), `title`, `category` (`auto`), `visibility`, `year`, `tags` |
| GET | `/documents/stats` | |
| GET / PATCH / DELETE | `/documents/:id` | GET includes `preview` (extracted text) |
| GET | `/documents/:id/download` | local: file stream; AWS: `{ url }` presigned for 5 minutes |

## AI Society Memory

`POST /ai/ask` with `{ question, conversationId? }` returns:

```json
{
  "conversationId": "conv_…",
  "answer": "…[1]…",
  "citations": [{ "ref": 1, "documentId": "doc_…", "title": "…", "section": "…", "excerpt": "…", "category": "event_report", "year": 2026 }],
  "confidence": "high|medium|low|none",
  "insufficient": false,
  "searchedDocuments": 11,
  "provider": "local|bedrock"
}
```

Other endpoints:

- `GET /ai/suggestions`
- `GET /ai/conversations`, `GET /ai/conversations/:id`, `DELETE /ai/conversations/:id` (the author's own conversations only)

## Handover

| Method | Path | Notes |
|---|---|---|
| POST | `/handover/generate` | `{ role }` → `{ suggestions[{ title, category, priority, source }] }` |
| GET / POST | `/handover/checklists` | POST: `{ title, role, outgoingUserId?, incomingUserId?, dueDate?, tasks[] }` |
| GET / DELETE | `/handover/checklists/:id` | |
| POST | `/handover/checklists/:id/tasks` | |
| PATCH | `/handover/checklists/:id/tasks/:taskId` | `{ status, assigneeId, dueDate, … }` |
| GET | `/handover/overview`, `/handover/missing` | |

## Vendors & sponsors

| Method | Path | Notes |
|---|---|---|
| GET | `/vendors?q&type&category&status&sort=name\|recent\|rating\|spend&page` | |
| POST / PATCH / DELETE | `/vendors[/:id]` | |
| GET | `/vendors/:id` | includes `engagements[]` |
| POST | `/vendors/:id/engagements` | `{ eventName, date, kind, amount, description, outcome }` |
| GET | `/vendors/stats` | |

## Events

| Method | Path | Notes |
|---|---|---|
| GET / POST | `/events` | |
| GET / PATCH / DELETE | `/events/:id` | `budget` is null for roles without `events:budget:read` |
| POST | `/events/:id/template` | |
| GET / POST | `/events/templates` | |
| POST | `/events/templates/:id/instantiate` | `{ name, startDate }` |

## Analytics

`GET /analytics/overview` returns headline KPIs, the retention score, handover status and trend, pending tasks, coverage, document and vendor breakdowns, gaps and recent activity.
