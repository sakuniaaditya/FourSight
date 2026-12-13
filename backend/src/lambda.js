/**
 * AWS Lambda entry point (API Gateway HTTP API → Express via serverless-http).
 * Optional runtime secrets are loaded once per cold start from Secrets Manager
 * (APP_SECRET_ARN) and merged into process.env BEFORE the app modules load.
 */
import serverless from 'serverless-http';

let handlerPromise;

async function loadSecrets() {
  const arn = process.env.APP_SECRET_ARN;
  if (!arn) return;
  const { SecretsManagerClient, GetSecretValueCommand } = await import('@aws-sdk/client-secrets-manager');
  const sm = new SecretsManagerClient({ region: process.env.AWS_REGION });
  const res = await sm.send(new GetSecretValueCommand({ SecretId: arn }));
  const values = JSON.parse(res.SecretString || '{}');
  for (const [k, v] of Object.entries(values)) {
    if (typeof v === 'string' && !process.env[k]) process.env[k] = v;
  }
}

async function init() {
  await loadSecrets();
  const { createApp } = await import('./app.js');
  return serverless(createApp(), { binary: ['application/pdf', 'application/octet-stream', 'multipart/form-data'] });
}

export const handler = async (event, context) => {
  handlerPromise ??= init();
  const h = await handlerPromise;
  return h(event, context);
};
