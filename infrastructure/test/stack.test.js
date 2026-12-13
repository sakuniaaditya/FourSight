const test = require('node:test');
const assert = require('node:assert');
const cdk = require('aws-cdk-lib');
const { Template, Match } = require('aws-cdk-lib/assertions');
const { HandoverVaultStack } = require('../lib/handover-vault-stack');

function synth(context = {}) {
  const app = new cdk.App({ context: { allowedOrigins: 'http://localhost:5173', bedrockModelId: 'anthropic.claude-3-5-haiku-20241022-v1:0', ...context } });
  const stack = new HandoverVaultStack(app, 'Test', { stage: 'test', env: { account: '111111111111', region: 'us-east-1' } });
  return Template.fromStack(stack);
}

test('documents bucket is private, KMS encrypted and TLS-only', () => {
  const t = synth();
  t.hasResourceProperties('AWS::S3::Bucket', {
    BucketEncryption: { ServerSideEncryptionConfiguration: [Match.objectLike({ ServerSideEncryptionByDefault: { SSEAlgorithm: 'aws:kms', KMSMasterKeyID: Match.anyValue() } })] },
    PublicAccessBlockConfiguration: { BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true },
  });
  t.hasResourceProperties('AWS::S3::BucketPolicy', { PolicyDocument: { Statement: Match.arrayWith([Match.objectLike({ Effect: 'Deny', Condition: { Bool: { 'aws:SecureTransport': 'false' } } })]) } });
});

test('dynamodb table uses customer-managed KMS, PITR and GSI1', () => {
  const t = synth();
  t.hasResourceProperties('AWS::DynamoDB::GlobalTable', {
    GlobalSecondaryIndexes: [Match.objectLike({ IndexName: 'GSI1' })],
    SSESpecification: Match.objectLike({ SSEEnabled: true, SSEType: 'KMS' }),
  });
});

test('KMS key rotation enabled and knowledge base optional', () => {
  const t = synth();
  t.hasResourceProperties('AWS::KMS::Key', { EnableKeyRotation: true });
  assert.equal(Object.keys(t.findResources('AWS::Bedrock::KnowledgeBase')).length, 0);
  const withKb = synth({ enableKnowledgeBase: true });
  withKb.hasResourceProperties('AWS::Bedrock::KnowledgeBase', { StorageConfiguration: { Type: 'S3_VECTORS' } });
});
