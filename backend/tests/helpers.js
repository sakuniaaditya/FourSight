import request from 'supertest';
import { createApp } from '../src/app.js';
import { setStore } from '../src/db/index.js';
import { createMemoryStore } from '../src/db/memoryStore.js';
import { seedDemo } from '../src/seed/seed.js';
import { DEMO_PASSWORD } from '../src/seed/demoData.js';

/** Fresh isolated in-memory DB + seeded demo data + express app. */
export async function setupApp() {
  setStore(createMemoryStore());
  const seed = await seedDemo();
  const app = createApp();
  const api = request(app);
  const tokens = {};

  async function login(email) {
    if (tokens[email]) return tokens[email];
    const res = await api.post('/api/auth/login').send({ email, password: DEMO_PASSWORD });
    if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
    tokens[email] = res.body.token;
    return res.body.token;
  }

  const as = async (email) => {
    const token = await login(email);
    const auth = (r) => r.set('Authorization', `Bearer ${token}`);
    return {
      get: (url) => auth(api.get(url)),
      post: (url) => auth(api.post(url)),
      patch: (url) => auth(api.patch(url)),
      delete: (url) => auth(api.delete(url)),
    };
  };

  return { app, api, seed, as, auroraId: seed.orgId, orionId: seed.secondOrgId };
}

export const EMAILS = {
  riya: 'riya.kapoor@aurora.demo', // vice_president, incoming president
  arjun: 'arjun.mehta@aurora.demo', // president, outgoing
  kabir: 'kabir.sen@aurora.demo', // secretary
  ananya: 'ananya.iyer@aurora.demo', // treasurer
  dev: 'dev.malhotra@aurora.demo', // member, incoming treasurer
  sara: 'sara.thomas@aurora.demo', // event lead
  neel: 'neel.joshi@aurora.demo', // member
  meera: 'meera.pillai@aurora.demo', // member
  vikram: 'vikram.rao@orion.demo', // president of the OTHER tenant
};
