import 'dotenv/config';
import crypto from 'node:crypto';
import { z } from 'zod';

const bool = (def) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : ['1', 'true', 'yes'].includes(v.toLowerCase())));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  APP_MODE: z.enum(['local', 'aws']).default('local'),
  JWT_SECRET: z.string().optional(),
  JWT_EXPIRES_IN: z.string().default('8h'),
  SEED_ON_START: bool(true),
  LOCAL_PERSIST: bool(true),
  SERVE_FRONTEND: bool(false), // serve frontend/dist from this server (single-service hosting, e.g. Render)
  MAX_UPLOAD_MB: z.coerce.number().positive().max(50).default(10),
  AWS_REGION: z.string().default('us-east-1'),
  DYNAMODB_TABLE: z.string().default('HandoverVault'),
  DOCUMENTS_BUCKET: z.string().optional(),
  KMS_KEY_ID: z.string().optional(),
  COGNITO_USER_POOL_ID: z.string().optional(),
  COGNITO_CLIENT_ID: z.string().optional(),
  APP_SECRET_ARN: z.string().optional(),
  BEDROCK_MODEL_ID: z.string().default('us.amazon.nova-lite-v1:0'),
  BEDROCK_KNOWLEDGE_BASE_ID: z.string().optional(),
  BEDROCK_DATA_SOURCE_ID: z.string().optional(),
  AI_PROVIDER: z.enum(['local', 'bedrock', '']).optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

const env = parsed.data;

if (env.APP_MODE === 'local' && !env.JWT_SECRET) {
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production local-auth mode');
  }
  // Ephemeral dev secret: tokens are invalidated on restart. Never used in production.
  env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
}

if (env.APP_MODE === 'aws') {
  const missing = ['DOCUMENTS_BUCKET', 'COGNITO_USER_POOL_ID', 'COGNITO_CLIENT_ID'].filter((k) => !env[k]);
  if (missing.length) throw new Error(`APP_MODE=aws requires: ${missing.join(', ')}`);
}

export const config = {
  ...env,
  isAws: env.APP_MODE === 'aws',
  isTest: env.NODE_ENV === 'test',
  aiProvider: env.AI_PROVIDER || (env.APP_MODE === 'aws' ? 'bedrock' : 'local'),
  corsOrigins: env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
  maxUploadBytes: Math.round(env.MAX_UPLOAD_MB * 1024 * 1024),
};
