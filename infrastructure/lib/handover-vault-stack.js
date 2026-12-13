const path = require('node:path');
const cdk = require('aws-cdk-lib');
const { Duration, RemovalPolicy, CfnOutput } = cdk;
const kms = require('aws-cdk-lib/aws-kms');
const s3 = require('aws-cdk-lib/aws-s3');
const dynamodb = require('aws-cdk-lib/aws-dynamodb');
const cognito = require('aws-cdk-lib/aws-cognito');
const lambda = require('aws-cdk-lib/aws-lambda');
const { NodejsFunction, OutputFormat } = require('aws-cdk-lib/aws-lambda-nodejs');
const logs = require('aws-cdk-lib/aws-logs');
const iam = require('aws-cdk-lib/aws-iam');
const secrets = require('aws-cdk-lib/aws-secretsmanager');
const apigw = require('aws-cdk-lib/aws-apigatewayv2');
const { HttpLambdaIntegration } = require('aws-cdk-lib/aws-apigatewayv2-integrations');
const cloudfront = require('aws-cdk-lib/aws-cloudfront');
const origins = require('aws-cdk-lib/aws-cloudfront-origins');
const s3deploy = require('aws-cdk-lib/aws-s3-deployment');
const fs = require('node:fs');

class HandoverVaultStack extends cdk.Stack {
  constructor(scope, id, props) {
    super(scope, id, props);
    const stage = props.stage;
    const ctx = (k) => this.node.tryGetContext(k);
    const prod = stage === 'prod';
    const removal = prod ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY;

    // ---------- Encryption at rest: one customer-managed key ----------
    const key = new kms.Key(this, 'DataKey', {
      alias: `alias/handover-vault-${stage}`,
      enableKeyRotation: true,
      removalPolicy: removal,
      description: 'Encrypts documents, DynamoDB table and secrets',
    });

    // ---------- Documents bucket (private, SSE-KMS, TLS-only) ----------
    const docs = new s3.Bucket(this, 'Documents', {
      encryption: s3.BucketEncryption.KMS,
      encryptionKey: key,
      bucketKeyEnabled: true,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      versioned: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      lifecycleRules: [{ noncurrentVersionExpiration: Duration.days(90) }],
      cors: [{ allowedMethods: [s3.HttpMethods.GET], allowedOrigins: String(ctx('allowedOrigins')).split(','), allowedHeaders: ['*'], maxAge: 300 }],
      removalPolicy: removal,
      autoDeleteObjects: !prod,
    });

    // ---------- DynamoDB single table ----------
    const table = new dynamodb.TableV2(this, 'Table', {
      tableName: `HandoverVault-${stage}`,
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      encryption: dynamodb.TableEncryptionV2.customerManagedKey(key),
      pointInTimeRecovery: true,
      deletionProtection: prod,
      removalPolicy: removal,
      globalSecondaryIndexes: [
        { indexName: 'GSI1', partitionKey: { name: 'GSI1PK', type: dynamodb.AttributeType.STRING }, sortKey: { name: 'GSI1SK', type: dynamodb.AttributeType.STRING } },
      ],
    });

    // ---------- Cognito ----------
    const userPool = new cognito.UserPool(this, 'Users', {
      userPoolName: `handover-vault-${stage}`,
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: { email: { required: true, mutable: false }, fullname: { required: true, mutable: true } },
      passwordPolicy: { minLength: 10, requireDigits: true, requireLowercase: true, requireUppercase: false, requireSymbols: false },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      featurePlan: cognito.FeaturePlan.ESSENTIALS,
      removalPolicy: removal,
    });
    const client = userPool.addClient('WebClient', {
      authFlows: { userPassword: true, userSrp: true },
      generateSecret: false,
      preventUserExistenceErrors: true,
      idTokenValidity: Duration.hours(8),
      accessTokenValidity: Duration.hours(8),
      refreshTokenValidity: Duration.days(7),
    });

    // ---------- Secrets Manager: optional runtime config (JSON) ----------
    const appSecret = new secrets.Secret(this, 'AppSecret', {
      secretName: `handover-vault/${stage}/app`,
      encryptionKey: key,
      description: 'Optional runtime config merged into env at Lambda cold start (JSON object)',
      generateSecretString: { secretStringTemplate: JSON.stringify({}), generateStringKey: 'INTERNAL_SIGNING_KEY', excludePunctuation: true, passwordLength: 48 },
    });

    // ---------- Optional: Bedrock Knowledge Base on S3 Vectors ----------
    let knowledgeBaseId = '';
    let dataSourceId = '';
    if (ctx('enableKnowledgeBase') === true || ctx('enableKnowledgeBase') === 'true') {
      const kb = this.createKnowledgeBase(docs, key, stage);
      knowledgeBaseId = kb.knowledgeBaseId;
      dataSourceId = kb.dataSourceId;
    }

    // ---------- API Lambda (Express via serverless-http) ----------
    const logGroup = new logs.LogGroup(this, 'ApiLogs', { retention: logs.RetentionDays.ONE_MONTH, removalPolicy: RemovalPolicy.DESTROY });
    const api = new NodejsFunction(this, 'ApiFunction', {
      entry: path.join(__dirname, '../../backend/src/lambda.js'),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 1024,
      timeout: Duration.seconds(29),
      logGroup,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        NODE_ENV: 'production',
        APP_MODE: 'aws',
        LOG_LEVEL: 'info',
        DYNAMODB_TABLE: table.tableName,
        DOCUMENTS_BUCKET: docs.bucketName,
        KMS_KEY_ID: key.keyArn,
        COGNITO_USER_POOL_ID: userPool.userPoolId,
        COGNITO_CLIENT_ID: client.userPoolClientId,
        APP_SECRET_ARN: appSecret.secretArn,
        BEDROCK_MODEL_ID: ctx('bedrockModelId'),
        BEDROCK_KNOWLEDGE_BASE_ID: knowledgeBaseId,
        BEDROCK_DATA_SOURCE_ID: dataSourceId,
        CORS_ORIGINS: ctx('allowedOrigins'),
        SEED_ON_START: 'false',
      },
      bundling: { format: OutputFormat.ESM, target: 'node22', minify: true, sourceMap: false, mainFields: ['module', 'main'], banner: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);", externalModules: ['@aws-sdk/*'], nodeModules: ['pdfjs-dist'] },
    });

    // ---------- Least-privilege IAM ----------
    table.grantReadWriteData(api); // table + GSI only
    docs.grantReadWrite(api, 'orgs/*'); // object prefix scoped
    docs.grantDelete(api, 'orgs/*');
    key.grantEncryptDecrypt(api);
    appSecret.grantRead(api);
    const modelArn = `arn:aws:bedrock:${this.region}::foundation-model/${ctx('bedrockModelId')}`;
    api.addToRolePolicy(new iam.PolicyStatement({ actions: ['bedrock:InvokeModel', 'bedrock:Converse'], resources: [modelArn, `arn:aws:bedrock:*::foundation-model/*`, `arn:aws:bedrock:${this.region}:${this.account}:inference-profile/*`] }));
    api.addToRolePolicy(new iam.PolicyStatement({ actions: ['bedrock:Retrieve', 'bedrock:StartIngestionJob'], resources: [`arn:aws:bedrock:${this.region}:${this.account}:knowledge-base/*`] }));
    api.addToRolePolicy(new iam.PolicyStatement({ actions: ['cognito-idp:SignUp', 'cognito-idp:ConfirmSignUp', 'cognito-idp:InitiateAuth'], resources: [userPool.userPoolArn] }));

    // ---------- HTTP API (TLS only, throttled) ----------
    const httpApi = new apigw.HttpApi(this, 'HttpApi', {
      apiName: `handover-vault-${stage}`,
      corsPreflight: {
        allowOrigins: String(ctx('allowedOrigins')).split(','),
        allowHeaders: ['authorization', 'content-type'],
        allowMethods: [apigw.CorsHttpMethod.ANY],
        maxAge: Duration.minutes(10),
      },
      defaultIntegration: new HttpLambdaIntegration('ApiIntegration', api),
    });
    const stageCfn = httpApi.defaultStage.node.defaultChild;
    stageCfn.defaultRouteSettings = { throttlingBurstLimit: 100, throttlingRateLimit: 50 };

    // ---------- Frontend hosting (private S3 + CloudFront OAC) ----------
    const site = new s3.Bucket(this, 'Site', { blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL, enforceSSL: true, encryption: s3.BucketEncryption.S3_MANAGED, removalPolicy: RemovalPolicy.DESTROY, autoDeleteObjects: true });
    const apiDomain = cdk.Fn.select(2, cdk.Fn.split('/', httpApi.apiEndpoint));
    const cdn = new cloudfront.Distribution(this, 'Cdn', {
      defaultBehavior: { origin: origins.S3BucketOrigin.withOriginAccessControl(site), viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS, responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS },
      additionalBehaviors: {
        '/api/*': {
          origin: new origins.HttpOrigin(apiDomain),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
          allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
          cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
          originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
        },
      },
      defaultRootObject: 'index.html',
      errorResponses: [{ httpStatus: 404, responseHttpStatus: 200, responsePagePath: '/index.html' }, { httpStatus: 403, responseHttpStatus: 200, responsePagePath: '/index.html' }],
      minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
    });
    const dist = path.join(__dirname, '../../frontend/dist');
    if (fs.existsSync(dist)) {
      new s3deploy.BucketDeployment(this, 'DeploySite', { sources: [s3deploy.Source.asset(dist)], destinationBucket: site, distribution: cdn, distributionPaths: ['/*'] });
    }

    new CfnOutput(this, 'ApiUrl', { value: `${httpApi.apiEndpoint}/api` });
    new CfnOutput(this, 'WebUrl', { value: `https://${cdn.distributionDomainName}` });
    new CfnOutput(this, 'UserPoolId', { value: userPool.userPoolId });
    new CfnOutput(this, 'UserPoolClientId', { value: client.userPoolClientId });
    new CfnOutput(this, 'DocumentsBucket', { value: docs.bucketName });
    new CfnOutput(this, 'TableName', { value: table.tableName });
    new CfnOutput(this, 'KnowledgeBaseId', { value: knowledgeBaseId || 'not-created (see docs/AWS_DEPLOYMENT.md)' });
  }

  /**
   * Bedrock Knowledge Base backed by Amazon S3 Vectors. Uses raw CloudFormation
   * types so it synthesizes regardless of the installed CDK L1 coverage.
   * Requires: Bedrock model access to Titan Text Embeddings V2 in this region.
   */
  createKnowledgeBase(docs, key, stage) {
    const embeddingModelArn = `arn:aws:bedrock:${this.region}::foundation-model/amazon.titan-embed-text-v2:0`;
    const vectorBucketName = `hv-vectors-${stage}-${this.account}`.slice(0, 63);
    const vectorBucket = new cdk.CfnResource(this, 'VectorBucket', { type: 'AWS::S3Vectors::VectorBucket', properties: { VectorBucketName: vectorBucketName } });
    const index = new cdk.CfnResource(this, 'VectorIndex', {
      type: 'AWS::S3Vectors::Index',
      properties: {
        VectorBucketName: vectorBucketName,
        IndexName: 'society-docs',
        DataType: 'float32',
        Dimension: 1024,
        DistanceMetric: 'cosine',
        MetadataConfiguration: { NonFilterableMetadataKeys: ['AMAZON_BEDROCK_TEXT', 'AMAZON_BEDROCK_METADATA'] },
      },
    });
    index.addDependency(vectorBucket);
    const vectorBucketArn = `arn:aws:s3vectors:${this.region}:${this.account}:bucket/${vectorBucketName}`;
    const indexArn = `${vectorBucketArn}/index/society-docs`;

    const kbRole = new iam.Role(this, 'KbRole', { assumedBy: new iam.ServicePrincipal('bedrock.amazonaws.com', { conditions: { StringEquals: { 'aws:SourceAccount': this.account } } }) });
    kbRole.addToPolicy(new iam.PolicyStatement({ actions: ['bedrock:InvokeModel'], resources: [embeddingModelArn] }));
    kbRole.addToPolicy(new iam.PolicyStatement({ actions: ['s3:GetObject', 's3:ListBucket'], resources: [docs.bucketArn, `${docs.bucketArn}/orgs/*`] }));
    kbRole.addToPolicy(new iam.PolicyStatement({ actions: ['s3vectors:*'], resources: [vectorBucketArn, `${vectorBucketArn}/*`] }));
    key.grantDecrypt(kbRole);

    const kb = new cdk.CfnResource(this, 'KnowledgeBase', {
      type: 'AWS::Bedrock::KnowledgeBase',
      properties: {
        Name: `handover-vault-${stage}`,
        RoleArn: kbRole.roleArn,
        KnowledgeBaseConfiguration: { Type: 'VECTOR', VectorKnowledgeBaseConfiguration: { EmbeddingModelArn: embeddingModelArn } },
        StorageConfiguration: { Type: 'S3_VECTORS', S3VectorsConfiguration: { VectorBucketArn: vectorBucketArn, IndexArn: indexArn } },
      },
    });
    kb.addDependency(index);
    kb.node.addDependency(kbRole);
    const ds = new cdk.CfnResource(this, 'KbDataSource', {
      type: 'AWS::Bedrock::DataSource',
      properties: {
        KnowledgeBaseId: kb.getAtt('KnowledgeBaseId'),
        Name: 'society-documents',
        DataSourceConfiguration: { Type: 'S3', S3Configuration: { BucketArn: docs.bucketArn, InclusionPrefixes: ['orgs/'] } },
        ServerSideEncryptionConfiguration: { KmsKeyArn: key.keyArn },
        VectorIngestionConfiguration: { ChunkingConfiguration: { ChunkingStrategy: 'FIXED_SIZE', FixedSizeChunkingConfiguration: { MaxTokens: 300, OverlapPercentage: 15 } } },
      },
    });
    return { knowledgeBaseId: kb.getAtt('KnowledgeBaseId').toString(), dataSourceId: ds.getAtt('DataSourceId').toString() };
  }
}

module.exports = { HandoverVaultStack };
