#!/usr/bin/env node
const cdk = require('aws-cdk-lib');
const { HandoverVaultStack } = require('../lib/handover-vault-stack');

const app = new cdk.App();
const stage = app.node.tryGetContext('stage') || 'dev';

new HandoverVaultStack(app, `HandoverVault-${stage}`, {
  stage,
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION || 'us-east-1' },
  description: 'Handover Vault — serverless institutional memory for college societies',
});
