<div align="center">

# 🔐 Handover Vault

### Leaders graduate. Knowledge shouldn't.

**AI-powered institutional memory and leadership-transition platform for college societies.**

Built by **Team FourSight** · AWS Hackathon, Track 7

![Node](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![AWS CDK](https://img.shields.io/badge/AWS%20CDK-JavaScript-FF9900?logo=amazonaws&logoColor=white)
![Bedrock](https://img.shields.io/badge/Amazon%20Bedrock-RAG-232F3E?logo=amazonaws&logoColor=white)
![Tests](https://img.shields.io/badge/tests-74%20passing-brightgreen)

</div>

---

## The problem

Every year the seniors who ran a college society graduate, and much of what they knew leaves with them:

- vendor and sponsor contacts
- how flagship events were actually executed
- past budgets
- mistakes the society already paid for once

The incoming team starts from scratch, rediscovers the same contacts and repeats the same mistakes.

## The solution

Handover Vault keeps that knowledge **with the society, not with individuals**, and gives it to the next team in three ways.

| | Capability | What it does |
|---|---|---|
| 🧠 | **AI Society Memory** | Ask questions in plain English about past events, vendors, sponsors and budgets. Every answer comes from the society's own documents, **cites its sources** and **declines to answer when the records don't contain the answer**. |
| ✅ | **Intelligent Handover** | Builds role-specific checklists from role responsibilities, lessons in past event reports, vendor relationships and event templates. You assign owners, set deadlines, track progress and see what information is still missing. |
| 🤝 | **Vendor & Sponsor Vault** | A permanent directory of contacts, pricing, engagement history and notes, owned by the society and kept through every change of leadership. |

It also includes:

- **Events & History**: past budgets, procedures, lessons learned and reusable event templates
- **Analytics**: a *knowledge-retention score* and coverage metrics
- **Leadership transitions**: the incoming leader takes over the role, and the outgoing leader becomes a read-only alumnus

> 💬 *"Which vendor handled last year's annual fest?"*
> → **Pulsewave Productions** handled sound, stage and lighting, coordinated by Rohan Das. `[1] Spectra 2026 — Annual Fest Post-Event Report`

---

## ✨ Features

<details open>
<summary><b>AI & knowledge</b></summary>

- Upload PDF, TXT, Markdown or CSV files. Text is extracted, categorized automatically, chunked and indexed for search.
- Retrieval-augmented question answering. Each answer shows clickable source citations, the exact supporting excerpt and a confidence level.
- **Authorization happens before retrieval.** The AI only searches documents the user is allowed to open, so finance-only budgets never appear in a regular member's answer.
- Questions with no support in the documents get an "insufficient information" reply instead of an invented answer.
- Each user's conversation history is private to them.

</details>

<details>
<summary><b>Handover</b></summary>

- AI-suggested checklist items for each role, each labelled with its source (a document lesson, a vendor or a template)
- Task owners, due dates and statuses (to do, in progress, blocked, done), with progress tracking
- Automatic detection of gaps: overdue or unassigned tasks, vendors without contact details, events without reports or lessons, missing document categories
- Outgoing → incoming transitions, completed in one click

</details>

<details>
<summary><b>Vendors, events & analytics</b></summary>

- Vendor and sponsor records you can create, edit and delete, with search, filters, sorting and paging
- Engagement history, total value, ratings, agreement end dates, and a "do-not-use" flag
- Event timeline with planned vs. actual budget charts, procedures and lessons
- Turn any past event into a reusable template, then plan the next edition from it
- Dashboard and analytics: handover progress, completion trend, document coverage, sponsorship vs. vendor spend, and recent activity

</details>

---

## 🏗️ Architecture

```mermaid
flowchart LR
  U[Browser · React + Vite] -->|HTTPS| CF[CloudFront]
  CF -->|static| S3W[(S3 · web app)]
  CF -->|/api/*| APIGW[API Gateway HTTP API]
  APIGW --> L[AWS Lambda · Express API]
  L -->|verify JWT| COG[Amazon Cognito]
  L --> DDB[(DynamoDB · single table · KMS)]
  L --> S3D[(S3 · documents · SSE-KMS)]
  L -->|Retrieve + tenant/visibility filter| KB[Bedrock Knowledge Base]
  KB --> S3V[(Amazon S3 Vectors)]
  L -->|Converse| LLM[Amazon Bedrock LLM]
  L --> SM[Secrets Manager]
```

### How a question is answered

```mermaid
flowchart LR
  Q[Question] --> A[Which documents may<br/>this role open?]
  A --> R[Retrieve ONLY from<br/>those documents]
  R --> F[Re-check each result<br/>against permissions]
  F --> G[Generate answer<br/>from passages only]
  G --> O[Answer + citations<br/>or 'insufficient information']
```

### Runs with or without AWS

The same Express app runs in two modes. `APP_MODE=local` needs **no AWS account** and powers the full demo.

| Concern | Local demo mode | AWS mode |
|---|---|---|
| Database | In-memory store, saved to a JSON file | Amazon DynamoDB |
| File storage | Local disk | Amazon S3 (SSE-KMS) |
| Authentication | bcrypt + signed JWT | Amazon Cognito |
| Retrieval | BM25 keyword search with synonyms | Bedrock Knowledge Base on S3 Vectors |
| Generation | Extractive: only quotes source sentences, each cited | Bedrock Converse with a citation-enforcing prompt |
| Secrets | Environment variables | AWS Secrets Manager |

---

## 🧰 Tech stack

| Layer | Technologies |
|---|---|
| **Frontend** | React, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Recharts, Lucide |
| **Backend** | Node.js, Express, Zod. Code is organized as routes → controllers → services → repositories → models. |
| **AWS** | Lambda, API Gateway, S3, DynamoDB, Cognito, Bedrock, Bedrock Knowledge Bases, S3 Vectors, Secrets Manager, KMS, CloudFront |
| **Infrastructure as code** | AWS CDK (JavaScript) |
| **Testing** | Vitest, Supertest, node:test (CDK assertions) |

JavaScript only — no TypeScript.

---

## 🚀 Quick start

**Requirements:** Node.js 20 or later.

```bash
npm install
npm run dev
```

| Service | URL |
|---|---|
| Web app | http://localhost:5173 |
| API | http://localhost:4000/api |
| API spec (OpenAPI) | http://localhost:4000/api/docs |

Open the web app and click **Try the live demo**. The first start seeds a fictional society automatically.

If you prefer Docker, run `docker compose up` instead.

### Demo accounts

All accounts are fictional and work in local mode only. The password for every account is **`HandoverDemo2026`**.

| Persona | Email | Role |
|---|---|---|
| ⭐ **Riya Kapoor** (start here) | `riya.kapoor@aurora.demo` | Vice President → **incoming President** |
| Arjun Mehta | `arjun.mehta@aurora.demo` | President, outgoing |
| Ananya Iyer | `ananya.iyer@aurora.demo` | Treasurer, outgoing |
| Kabir Sen | `kabir.sen@aurora.demo` | Secretary |
| Neel Joshi | `neel.joshi@aurora.demo` | Member (restricted view) |
| Vikram Rao | `vikram.rao@orion.demo` | President of a **different** society (isolation demo) |

---

## 🎬 Demo journey

1. **Log in** as Riya, the incoming President, with one click.
2. Open **AI Society Memory** and ask *"Which vendor handled last year's annual fest?"* You get a grounded answer with a citation.
3. Ask *"What mistakes should we avoid this year?"* You get lessons drawn from three historical reports.
4. Go to **Handover → Generate with AI**. You get a role-specific checklist with a source on every item.
5. **Assign** owners and due dates, then tick tasks off.
6. Open **Vendors & Sponsors → Novabyte Technologies** to see the contact, agreement end date and three past engagements.
7. Return to the **Dashboard** to track the transition.

**Security moments worth showing:**

- Sign in as **Neel** (a regular member) and ask about the sound budget. The finance document is never searched.
- Sign in as **Vikram** (another society). No data from Riya's society ever appears.
- As **Arjun**, open the audit log, or complete the Treasurer transition.

---

## 🔒 Security

| Control | Implementation |
|---|---|
| **Tenant isolation** | Every record is stored under its society's partition key (`ORG#<id>`), and repositories refuse to run without an organization ID. Requests for another society's data get a 404, so the API doesn't even reveal that the data exists. |
| **Role-based access** | Six roles (President, Vice President, Secretary, Treasurer, Event Lead, Member), checked on the server for every request. Guards prevent privilege escalation and removing the last President. |
| **Document permissions** | Four visibility levels (`all`, `leadership`, `finance`, `executive`), enforced on listing, viewing, downloading **and AI retrieval** |
| **Secure AI** | Permissions applied before retrieval; results filtered a second time; answers without citations rejected; text inside documents treated as data, never as instructions |
| **Encryption** | One customer-managed KMS key with rotation, used for S3, DynamoDB and secrets. TLS everywhere. |
| **Uploads** | Extension allow-list, MIME type check, file-signature check, UTF-8 check, 10 MB limit, sanitized file names |
| **Abuse protection** | Rate limits on login and AI questions, Helmet security headers, strict CORS, API Gateway throttling |
| **Audit** | Uploads, downloads, role changes, transitions and AI questions are logged, without storing document content |
| **Secrets** | Environment variables or Secrets Manager only. No credentials in the repository. |
| **Data** | 100% fictional seed data: no real personal, medical or payment information |

---

## 🧪 Testing

```bash
npm test                     # backend unit + API tests + end-to-end journey
npm test -w infrastructure   # CDK synthesis assertions
npm run lint && npm run build
```

| Suite | What it proves |
|---|---|
| Unit | File validation, chunking, categorization, permission rules, grounded answer generator |
| Authentication | Password policy, generic login errors, forged / expired / `alg:none` tokens rejected, invites |
| Authorization | Role checks, privilege escalation blocked, members can edit only their own tasks, budgets hidden from members |
| Tenant isolation | Every cross-society route and ID returns 404; the AI never crosses societies in either direction |
| Document permissions | Restricted files are hidden from listing, viewing, downloading and AI answers; deleted documents disappear from answers |
| RAG citations | Every `[n]` marker maps to a real, openable source; unsupported questions are refused; prompt injection fails |
| End-to-end | The complete 11-step demo journey |

**Result:** 74 tests passing (70 backend · 1 end-to-end · 3 infrastructure).

---

## 🆓 Free live demo (Render)

A zero-cost hosted demo that needs no AWS account and no credit card. One web service serves both the API and the frontend, in local mode, with the fictional demo data and the built-in extractive AI.

1. Sign in at [render.com](https://render.com) with GitHub.
2. Choose **New → Blueprint** and select this repository. Render reads [render.yaml](render.yaml).
3. Click **Apply** and wait about 5 minutes. Your URL is `https://handover-vault-xxxx.onrender.com`.

On the free plan, data resets on each restart (the demo re-seeds itself), and the service sleeps after 15 idle minutes; the next visit takes about a minute to wake it.

## ☁️ Deploying to AWS

```bash
cd infrastructure && npx cdk bootstrap    # once per account and region
npm run deploy -- --stage dev             # add --kb for a Bedrock Knowledge Base on S3 Vectors
```

The CDK stack creates:

- a KMS key
- S3 buckets for documents and the web app
- the DynamoDB table
- the Cognito user pool
- the Secrets Manager secret
- the Lambda function and API Gateway
- the CloudFront distribution
- least-privilege IAM roles
- an optional Bedrock Knowledge Base on S3 Vectors

**Manual steps:**

1. Enable **Bedrock model access** in the AWS console: the generation model, plus Titan Text Embeddings V2 if you use `--kb`.
2. Use a region that supports S3 Vectors when deploying with `--kb`.
3. Configure SES for Cognito emails if you need more than the default daily sending limit.
4. Redeploy with `--origins <WebUrl>` to restrict CORS to your CloudFront URL.

> ⚠️ **Honest status:** the CDK stack synthesizes and passes its assertion tests, but it has **not yet been deployed** to a live AWS account.

---

## 📁 Project structure

```
handover-vault/
├── backend/          Express API: modules/<feature>/{routes,controller,service,model}, db/, ai/, security/, seed/
├── frontend/         React app: pages/, components/, hooks/, context/, lib/api.js
├── infrastructure/   AWS CDK stack (JavaScript) + assertion tests
├── tests/e2e/        End-to-end demo journey
├── scripts/          dev runner and deploy script
├── docs/             architecture, API and deployment guides
└── docker-compose.yml
```

---

## ⚠️ Known limitations

- Local mode uses keyword retrieval. Semantic search needs the Bedrock Knowledge Base in AWS mode.
- Scanned (image-only) PDFs can't be read because there is no OCR yet. Amazon Textract is the natural next step.
- Bedrock Knowledge Base ingestion is asynchronous, so a new upload becomes searchable a short time after it finishes.
- The demo seed is local-only. In AWS mode, register through Cognito and create your society in the app.

---

## 👥 Team FourSight

Built for the AWS Hackathon, Track 7: *Institutional Memory & Leadership Transition*.

<div align="center">
<sub>All names, companies, figures and contacts in the demo data are fictional.</sub>
</div>
