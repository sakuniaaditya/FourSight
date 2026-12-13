# AWS Deployment

> **Status:** the CDK stack synthesizes, and its assertion tests pass (`npm test -w infrastructure`). It has **not** been deployed by the authors. Treat your first deploy as a verification run.

## What gets created

| Resource | Purpose |
|---|---|
| KMS key (rotation on) | Encrypts the documents bucket, DynamoDB table and app secret |
| S3 `Documents` bucket | Uploaded files plus `*.metadata.json` sidecars (orgId, visibility, documentId) for KB filtering. Private, SSE-KMS, TLS-only, versioned. |
| DynamoDB `HandoverVault-<stage>` | Single table with GSI1, on-demand billing, PITR, customer-managed KMS |
| Cognito user pool + web client | Email sign-up and verification, password policy, `USER_PASSWORD_AUTH` |
| Secrets Manager `handover-vault/<stage>/app` | Optional JSON config merged into env at cold start |
| Lambda (Node 22, ARM) | The Express API, bundled with esbuild, X-Ray enabled |
| API Gateway HTTP API | Proxies to Lambda; CORS allow-list; throttling 50 rps with a burst of 100 |
| CloudFront + private S3 site | Serves the SPA (OAC) and routes `/api/*` to API Gateway |
| *(optional, `--kb`)* Bedrock Knowledge Base + S3 Vectors bucket/index + data source | Semantic retrieval |

## Prerequisites

1. An AWS account. Credentials in your shell (`aws configure` or SSO) need permission to create the resources above. CloudFormation admin rights are simplest.
2. Node 20 or later. Bootstrap CDK once per account and region: `cd infrastructure && npx cdk bootstrap`.
3. **Bedrock model access.** This is a manual step in the console: Bedrock → Model access. Enable:
   - the generation model (default `us.amazon.nova-lite-v1:0`, Amazon Nova Lite via the US cross-region inference profile; no use-case form needed). Pick another with `npm run deploy -- --model <id>`, e.g. `us.anthropic.claude-haiku-4-5-20251001-v1:0` (Anthropic models need a one-time use-case form in the Bedrock console).
   - **Amazon Titan Text Embeddings V2**, if you enable the Knowledge Base.
4. Make sure your region supports Bedrock Knowledge Bases with **S3 Vectors** (for example `us-east-1` or `us-west-2`). If it doesn't, deploy without `--kb`, or create a KB manually with another vector store (see below).

## Deploy

```bash
npm install
npm run deploy -- --stage dev                 # without Knowledge Base
npm run deploy -- --stage dev --kb            # with Bedrock KB on S3 Vectors
# then lock CORS to the CloudFront URL from the outputs:
npm run deploy -- --stage dev --origins https://dxxxxxxxx.cloudfront.net
```

Outputs: `WebUrl`, `ApiUrl`, `UserPoolId`, `UserPoolClientId`, `DocumentsBucket`, `TableName`, `KnowledgeBaseId`.

## Manual / post-deploy steps

- **Cognito email:** the default Cognito sender has a low daily limit. For real use, configure SES.
- **First society:** the demo seed is local-only. Register in the UI, confirm the emailed code, sign in, then create your society. You become its President.
- **Knowledge Base created manually** (if not using `--kb`): create a KB whose data source is the `DocumentsBucket` with prefix `orgs/`. Use any supported vector store; the S3 Vectors quick-create works. Then set `BEDROCK_KNOWLEDGE_BASE_ID` and `BEDROCK_DATA_SOURCE_ID` on the Lambda. Metadata filtering uses the `orgId` and `visibility` attributes from the sidecar files.
- **Without a KB**, AWS mode retrieves from the DynamoDB chunk index (BM25) and generates with Bedrock Converse. This is fully functional, but retrieval is lexical rather than semantic.
- **Secrets:** add any extra runtime values as JSON keys in the `handover-vault/<stage>/app` secret.
- **Production stage** (`--stage prod`): enables `RETAIN` removal policies and DynamoDB deletion protection.

## Environment variables (backend)

| Variable | Mode | Description |
|---|---|---|
| `APP_MODE` | both | `local` (default) or `aws` |
| `PORT`, `LOG_LEVEL`, `CORS_ORIGINS` | both | Server basics; comma-separated CORS allow-list |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | local | HS256 secret (random per boot if unset in development) and token lifetime |
| `SEED_ON_START`, `LOCAL_PERSIST` | local | Seed when the DB is empty; persist to `backend/data/db.json` |
| `MAX_UPLOAD_MB` | both | Upload limit (default 10) |
| `AWS_REGION`, `DYNAMODB_TABLE`, `DOCUMENTS_BUCKET`, `KMS_KEY_ID` | aws | Data plane |
| `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID` | aws | Authentication |
| `APP_SECRET_ARN` | aws | Secrets Manager JSON merged into env |
| `BEDROCK_MODEL_ID`, `BEDROCK_KNOWLEDGE_BASE_ID`, `BEDROCK_DATA_SOURCE_ID` | aws | AI |
| `AI_PROVIDER` | both | Force `local` or `bedrock` |
| `VITE_API_URL` | frontend | API base (default `/api`) |

All values are listed in [.env.example](../.env.example). The CDK stack sets them on the Lambda automatically.

## Cost notes

Every resource is serverless and pay-per-use. The main variable costs are Bedrock tokens and embeddings, and CloudFront and API requests. KMS costs about $1 per month per key.

## Tear down

Run `cd infrastructure && npx cdk destroy -c stage=dev`. Non-prod stages delete their buckets and table.
