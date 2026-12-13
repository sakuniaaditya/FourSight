import { seedDemo } from './seed.js';
import { getStore } from '../db/index.js';
import { DEMO_PASSWORD, DEMO_PERSONAS } from './demoData.js';

import { config } from '../config/env.js';

if (config.isAws) {
  console.error('The demo seed is for local mode only (demo users have local passwords, not Cognito accounts).');
  process.exit(1);
}

const reset =process.argv.includes('--reset') || process.env.SEED_RESET === 'true';

const result = await seedDemo({ reset });
getStore().flush?.();

if (result.skipped) {
  console.log('Demo data already present. Use `npm run seed -- --reset` to rebuild it.');
} else {
  console.log(`Seeded ${result.users} users and ${result.documents} documents.`);
  console.log('\nDemo accounts (fictional, local mode only):');
  for (const [persona, p] of Object.entries(DEMO_PERSONAS)) console.log(`  ${persona.padEnd(20)} ${p.email}`);
  console.log(`  password: ${DEMO_PASSWORD}`);
}
process.exit(0);
