import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config/env.js';
import { createMemoryStore } from './memoryStore.js';
import { createDynamoStore } from './dynamoStore.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(here, '../../data');

let store;

export function getStore() {
  if (!store) {
    store = config.isAws
      ? createDynamoStore({ tableName: config.DYNAMODB_TABLE, region: config.AWS_REGION })
      : createMemoryStore({ persistFile: config.LOCAL_PERSIST ? path.join(DATA_DIR, 'db.json') : null });
  }
  return store;
}

/** Test helper: swap the store (e.g. fresh memory store per test file). */
export function setStore(s) {
  store = s;
}
