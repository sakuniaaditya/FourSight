// Build the frontend, then deploy the CDK stack. Requires AWS credentials in your shell
// (aws configure / SSO) and a bootstrapped account: `npx cdk bootstrap` once per account/region.
// Usage: npm run deploy -- --stage dev --origins https://dxxxx.cloudfront.net [--kb] [--model <bedrock model or inference-profile id>]
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const get = (flag, def) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : def);
const stage = get('--stage', 'dev');
const origins = get('--origins', 'http://localhost:5173');
const kb = args.includes('--kb');
const model = get('--model', '');

const run = (cmd, cwd = '.') => {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd, env: { ...process.env, VITE_API_URL: '/api' } });
};

run('npm run build -w frontend');
run(`npx cdk deploy --require-approval broadening -c stage=${stage} -c allowedOrigins=${origins} -c enableKnowledgeBase=${kb}${model ? ` -c bedrockModelId=${model}` : ''}`, 'infrastructure');
console.log('\nDeployed. Note the WebUrl output; re-run with --origins <WebUrl> to lock CORS to it.');
