import { getStore } from './index.js';
import { keys, strip } from './keys.js';

/** Users, organizations, memberships and invites (cross-partition identity records). */
export const users = {
  async getById(id) {
    return strip(await getStore().get(keys.userPk(id), 'PROFILE'));
  },
  /** Includes passwordHash — only for the auth service. */
  async getByEmailWithSecret(email) {
    const [item] = await getStore().queryGsi1(keys.email(email), 'USER');
    return item ? strip(item) : null;
  },
  async getByEmail(email) {
    const u = await this.getByEmailWithSecret(email);
    if (!u) return null;
    // eslint-disable-next-line no-unused-vars
    const { passwordHash, ...safe } = u;
    return safe;
  },
  async create(user) {
    return getStore().putIfAbsent({
      ...user,
      email: user.email.toLowerCase(),
      PK: keys.userPk(user.id),
      SK: 'PROFILE',
      GSI1PK: keys.email(user.email),
      GSI1SK: 'USER',
    });
  },
  async update(user) {
    const existing = await getStore().get(keys.userPk(user.id), 'PROFILE');
    const item = { ...existing, ...user, PK: keys.userPk(user.id), SK: 'PROFILE' };
    await getStore().put(item);
    return strip(item);
  },
};

export const orgs = {
  async get(orgId) {
    return strip(await getStore().get(keys.orgPk(orgId), 'META'));
  },
  async put(org) {
    await getStore().put({
      ...org,
      PK: keys.orgPk(org.id),
      SK: 'META',
      GSI1PK: `ORGSLUG#${org.slug}`,
      GSI1SK: 'ORG',
    });
    return org;
  },
  async getBySlug(slug) {
    const [item] = await getStore().queryGsi1(`ORGSLUG#${slug}`, 'ORG');
    return strip(item);
  },
};

export const memberships = {
  async get(orgId, userId) {
    return strip(await getStore().get(keys.orgPk(orgId), `MEMBER#${userId}`));
  },
  async listForOrg(orgId) {
    return (await getStore().query(keys.orgPk(orgId), 'MEMBER#')).map(strip);
  },
  async listForUser(userId) {
    return (await getStore().queryGsi1(keys.userPk(userId), 'ORG#')).map(strip);
  },
  async put(m) {
    await getStore().put({
      ...m,
      PK: keys.orgPk(m.orgId),
      SK: `MEMBER#${m.userId}`,
      GSI1PK: keys.userPk(m.userId),
      GSI1SK: `ORG#${m.orgId}`,
    });
    return m;
  },
  async remove(orgId, userId) {
    await getStore().delete(keys.orgPk(orgId), `MEMBER#${userId}`);
  },
};

export const invites = {
  async put(inv) {
    const email = inv.email.toLowerCase();
    await getStore().put({
      ...inv,
      email,
      PK: keys.orgPk(inv.orgId),
      SK: `INVITE#${email}`,
      GSI1PK: `INVITE#${email}`,
      GSI1SK: `ORG#${inv.orgId}`,
    });
    return inv;
  },
  async listForOrg(orgId) {
    return (await getStore().query(keys.orgPk(orgId), 'INVITE#')).map(strip);
  },
  async listForEmail(email) {
    return (await getStore().queryGsi1(`INVITE#${email.toLowerCase()}`, 'ORG#')).map(strip);
  },
  async remove(orgId, email) {
    await getStore().delete(keys.orgPk(orgId), `INVITE#${email.toLowerCase()}`);
  },
};
