# Architecture

## Folder structure

```
handover-vault/
├─ backend/                 Express API (ESM JavaScript)
│  ├─ src/
│  │  ├─ app.js             Express app: middleware, tenant router
│  │  ├─ server.js          Local HTTP server (seeds on first boot)
│  │  ├─ lambda.js          AWS Lambda handler (serverless-http + Secrets Manager)
│  │  ├─ config/env.js      Zod-validated environment
│  │  ├─ middleware/        auth (authenticate, requireOrgMember, requirePermission), validate, errors, request logging
│  │  ├─ security/          RBAC policy + document visibility, token verification (local JWT / Cognito)
│  │  ├─ db/                Store adapters (memory, DynamoDB), key design, repositories
│  │  ├─ storage/           Local disk / S3 (SSE-KMS, presigned URLs, KB metadata sidecars)
│  │  ├─ ai/                Retrieval (BM25 / Bedrock KB), generation (extractive / Bedrock Converse)
│  │  ├─ modules/<feature>/ routes → controller → service → repositories; *.model.js = Zod models
│  │  └─ seed/              Fictional demo data
│  └─ tests/                unit/, api/ (Vitest + Supertest)
├─ frontend/                React + Vite + Tailwind + TanStack Query + RHF/Zod + Recharts
│  └─ src/ pages/, components/ui, components/layout, context/, hooks/, lib/api.js (central client)
├─ infrastructure/          AWS CDK (JavaScript) stack + assertion tests
├─ tests/e2e/               End-to-end demo journey test
├─ scripts/                 dev runner, deploy script
└─ docs/
```

## Request flow and tenant isolation

```mermaid
sequenceDiagram
  participant C as Client
  participant A as authenticate
  participant T as requireOrgMember
  participant P as requirePermission
  participant S as Service
  participant R as Repository (ORG#orgId partition)
  C->>A: Bearer token
  A->>A: verify JWT (Cognito JWKS / HS256)
  A->>T: req.user
  T->>T: membership(orgId, userId)? else 404
  T->>P: req.membership (role, status)
  P->>P: role ∈ PERMISSIONS[perm]? else 403
  P->>S: handler
  S->>R: every call requires orgId
```

- All tenant data lives in the DynamoDB partition `ORG#<orgId>`. The repository API cannot be called without an `orgId`, so cross-tenant reads are structurally impossible.
- Non-members get **404**, not 403, so they can't tell whether an organization or resource exists.
- Request bodies are Zod-parsed and unknown keys are stripped, which means a client cannot inject `orgId`, `role` or similar fields.

## Database design (single table)

| Entity | PK | SK | GSI1PK / GSI1SK |
|---|---|---|---|
| User | `USER#id` | `PROFILE` | `EMAIL#email` / `USER` |
| Organization | `ORG#id` | `META` | `ORGSLUG#slug` / `ORG` |
| Membership | `ORG#orgId` | `MEMBER#userId` | `USER#userId` / `ORG#orgId` |
| Invite | `ORG#orgId` | `INVITE#email` | `INVITE#email` / `ORG#orgId` |
| Document / Chunk | `ORG#orgId` | `DOC#id` / `CHUNK#docId#n` | |
| Conversation | `ORG#orgId` | `CONV#userId#id` (private to its author) | |
| Checklist / Task | `ORG#orgId` | `CHECKLIST#id` / `TASK#checklistId#id` | |
| Vendor / Engagement | `ORG#orgId` | `VENDOR#id` / `ENGAGEMENT#vendorId#id` | |
| Event / Template | `ORG#orgId` | `EVENT#id` / `TEMPLATE#id` | |
| Transition | `ORG#orgId` | `TRANSITION#id` | |
| Audit | `ORG#orgId` | `AUDIT#isoTs#id` (time-ordered) | |

Access patterns:

- Everything for one org by type is a `begins_with(SK)` query.
- A user's organizations, login by email, and invites by email go through GSI1.
- Lists are paginated in the service layer (`page`, `pageSize`, max 100).

## AI / RAG pipeline

```mermaid
flowchart TD
  Up[Upload] --> V[Validate ext + MIME + magic bytes + size]
  V --> X[Extract text · pdfjs / UTF-8]
  X --> Cat[Categorize] --> Ch[Chunk ~700 chars w/ section headings]
  Ch --> DB[(Chunks in DynamoDB)]
  Up --> S3[(S3 object + metadata.json: orgId, visibility, documentId)]
  S3 -.StartIngestionJob.-> KB[Bedrock KB / S3 Vectors]
  Q[Question] --> AZ[allowedDocumentIds(role, visibility)]
  AZ --> R{Retriever}
  R -->|aws + KB| KBR[KB Retrieve with filter orgId AND visibility IN allowed]
  R -->|local| BM[BM25 over allowed chunks only]
  KBR --> PF[Post-filter: documentId ∈ allowed]
  BM --> PF
  PF --> G{Generator}
  G -->|bedrock| CV[Converse: cite as [n], or INSUFFICIENT_CONTEXT]
  G -->|local| EX[Extractive: only verbatim sentences, each cited]
  CV --> Out[Answer + citations + confidence]
  EX --> Out
```

The pipeline applies authorization before retrieval, so the model never sees a document the user can't open. Bedrock answers that cite nothing are treated as ungrounded and replaced with the insufficient-information response. Text inside passages is treated as data: the system prompt tells the model to ignore instructions it finds there.

## Authentication and authorization

- **Local mode:** bcrypt (cost 12) passwords and HS256 JWTs. The JWT has an issuer and expiry, and the server pins the algorithm. Demo login is disabled in AWS mode.
- **AWS mode:** Cognito sign-up, confirmation and `USER_PASSWORD_AUTH`. ID tokens are verified with `aws-jwt-verify` against the JWKS, which also checks issuer, audience and expiry. The user profile is keyed by the Cognito `sub`.
- **Roles:** President, Vice President, Secretary, Treasurer, Event Lead and Member. Permissions are defined in [backend/src/security/permissions.js](../backend/src/security/permissions.js). Notable rules:
  - Only the President can grant executive roles or run transitions.
  - An organization must always keep at least one President.
  - Members can only update the status of tasks assigned to them.
  - Alumni have read-only access and can see only `all`-visibility documents.
- **Document visibility:** `all`, `leadership`, `finance` (executive + treasurer) and `executive`. Visibility is enforced on list, get, download and AI retrieval.

## Security controls

| Control | Implementation |
|---|---|
| Transport | CloudFront TLS 1.2+, S3 `enforceSSL`, API Gateway HTTPS only |
| At rest | One customer-managed KMS key with rotation, used for S3 (SSE-KMS), DynamoDB and the Secrets Manager secret |
| Secrets | Environment variables only; Lambda loads `APP_SECRET_ARN` from Secrets Manager. No secrets are in the repository. |
| Uploads | Extension allow-list, MIME match, PDF magic bytes, UTF-8 and no-NUL check for text, 10 MB limit, sanitized filenames, path-traversal-safe storage keys, PDF parsed with eval disabled |
| Abuse | Rate limits: global, authentication (30 per 15 min), AI (20 per min per user); API Gateway throttling |
| Headers | Helmet, strict CORS allow-list, `x-powered-by` disabled, `nosniff` on downloads |
| Logging | Structured JSON logs with request IDs; keys such as password, token, secret and authorization are redacted |
| Audit | Uploads, downloads, deletions, role changes, transitions, AI queries and task assignments are recorded in a time-ordered per-org audit log (no content stored) |
| Account enumeration | Constant-time-ish login (dummy bcrypt compare); generic error messages; Cognito `preventUserExistenceErrors` |
| IAM | Lambda gets table read/write, S3 `orgs/*` prefix only, KMS encrypt/decrypt on one key, one secret, Bedrock invoke/retrieve, and Cognito sign-up/auth on one pool |

## Testing

| Suite | Coverage |
|---|---|
| `backend/tests/unit` | File validation, chunking, categorization, RBAC policy, visibility, grounded generator |
| `backend/tests/api/auth` | Register, login, password policy, generic errors, forged/expired/`alg:none` tokens, invites |
| `backend/tests/api/authorization` | Role checks, privilege escalation, last-President guard, own-task rule, budget visibility, field stripping |
| `backend/tests/api/tenantIsolation` | 404 on every cross-tenant route and ID, AI isolation in both directions, private conversations, cross-tenant assignees |
| `backend/tests/api/documents` | Text and PDF ingestion, 415 and 413 errors, visibility filtering, download audit, deletion removes content from RAG |
| `backend/tests/api/rag` | Demo answers and citations, marker-to-citation consistency, refusals, permission-before-retrieval, prompt injection |
| `backend/tests/api/handoverVendors` | AI checklist, assignment, progress, missing info, vendor CRUD and history, templates, analytics, transitions |
| `tests/e2e/demoJourney` | The full 11-step demo journey |
| `infrastructure/test` | Synth assertions: encryption, TLS, PITR, GSI, optional KB |

## Known limitations

- The local retriever is lexical (BM25 with synonyms), not semantic. Semantic retrieval requires the Bedrock KB in AWS mode.
- Scanned (image-only) PDFs produce no text because there is no OCR. Textract could be added.
- Bedrock KB ingestion is asynchronous. In AWS mode a new document becomes retrievable after its ingestion job completes; until then the DB-chunk path is not used for KB-configured deployments.
- Analytics aggregate in the request. That is fine for society-scale data; large tenants would need precomputed counters (DynamoDB Streams).
- The demo seed is local-only. In AWS mode, register through Cognito and create the society in the UI.
- Tokens are kept in `sessionStorage`. A hardened deployment would add a strict CSP or an httpOnly cookie BFF.
- Infrastructure is synthesized and assertion-tested, but **this project has not been deployed to an AWS account**.
