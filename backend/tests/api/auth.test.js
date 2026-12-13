import { beforeAll, describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import { setupApp, EMAILS } from '../helpers.js';

let ctx;
beforeAll(async () => {
  ctx = await setupApp();
});

describe('authentication', () => {
  it('registers a new user and returns a token (local mode)', async () => {
    const res = await ctx.api.post('/api/auth/register').send({ name: 'Test User', email: 'new.user@example.test', password: 'Sup3rSecurePass' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('rejects duplicate registration', async () => {
    const res = await ctx.api.post('/api/auth/register').send({ name: 'Dup', email: EMAILS.riya, password: 'Sup3rSecurePass' });
    expect(res.status).toBe(409);
  });

  it('enforces password policy', async () => {
    const res = await ctx.api.post('/api/auth/register').send({ name: 'Weak', email: 'weak@example.test', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('rejects wrong password with a generic message', async () => {
    const res = await ctx.api.post('/api/auth/login').send({ email: EMAILS.riya, password: 'WrongPassword1' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
    const unknown = await ctx.api.post('/api/auth/login').send({ email: 'nobody@example.test', password: 'WrongPassword1' });
    expect(unknown.body.error.message).toBe('Invalid email or password');
  });

  it('demo login returns the incoming president persona', async () => {
    const res = await ctx.api.post('/api/auth/demo').send({ persona: 'incoming_president' });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(EMAILS.riya);
  });

  it('GET /me returns memberships and effective permissions', async () => {
    const client = await ctx.as(EMAILS.riya);
    const res = await client.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.organizations).toHaveLength(1);
    expect(res.body.organizations[0].name).toBe('Aurora Society');
    expect(res.body.organizations[0].leadershipStatus).toBe('incoming');
    expect(res.body.organizations[0].permissions).toContain('handover:manage');
  });

  it('rejects missing, malformed, forged and expired tokens', async () => {
    expect((await ctx.api.get('/api/auth/me')).status).toBe(401);
    expect((await ctx.api.get('/api/auth/me').set('Authorization', 'Bearer not-a-jwt')).status).toBe(401);
    const forged = jwt.sign({ sub: 'usr_x', email: 'x@y.z' }, 'attacker-secret', { issuer: 'handover-vault-local' });
    expect((await ctx.api.get('/api/auth/me').set('Authorization', `Bearer ${forged}`)).status).toBe(401);
    const expired = jwt.sign({ sub: 'usr_x' }, process.env.JWT_SECRET, { issuer: 'handover-vault-local', expiresIn: -10 });
    expect((await ctx.api.get('/api/auth/me').set('Authorization', `Bearer ${expired}`)).status).toBe(401);
    const noneAlg = jwt.sign({ sub: 'usr_x' }, null, { algorithm: 'none', issuer: 'handover-vault-local' });
    expect((await ctx.api.get('/api/auth/me').set('Authorization', `Bearer ${noneAlg}`)).status).toBe(401);
  });

  it('protects org routes from unauthenticated access', async () => {
    const res = await ctx.api.get(`/api/orgs/${ctx.auroraId}/vendors`);
    expect(res.status).toBe(401);
  });

  it('accepts a pending invite on registration', async () => {
    const arjun = await ctx.as(EMAILS.arjun);
    const inv = await arjun.post(`/api/orgs/${ctx.auroraId}/members`).send({ email: 'fresh.recruit@example.test', role: 'member' });
    expect(inv.status).toBe(201);
    expect(inv.body.type).toBe('invite');
    const reg = await ctx.api.post('/api/auth/register').send({ name: 'Fresh Recruit', email: 'fresh.recruit@example.test', password: 'Sup3rSecurePass' });
    const me = await ctx.api.get('/api/auth/me').set('Authorization', `Bearer ${reg.body.token}`);
    expect(me.body.organizations.map((o) => o.id)).toContain(ctx.auroraId);
  });
});
