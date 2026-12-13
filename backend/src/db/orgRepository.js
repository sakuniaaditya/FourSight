import { getStore } from './index.js';
import { keys, strip } from './keys.js';

/**
 * Generic repository for organization-scoped entities. Every method REQUIRES orgId,
 * so it is impossible to read or write another tenant's partition through this API.
 *
 * @param {string} prefix   SK prefix, e.g. 'VENDOR'
 * @param {(e: object) => string} [skOf]  custom SK builder for composite keys
 */
export function createOrgRepository(prefix, skOf = (e) => `${prefix}#${e.id}`) {
  const assertOrg = (orgId) => {
    if (!orgId || typeof orgId !== 'string') throw new Error(`${prefix} repository requires orgId`);
  };

  return {
    async list(orgId, subPrefix = '') {
      assertOrg(orgId);
      const items = await getStore().query(keys.orgPk(orgId), `${prefix}#${subPrefix}`);
      return items.map(strip);
    },
    async getBySk(orgId, sk) {
      assertOrg(orgId);
      return strip(await getStore().get(keys.orgPk(orgId), sk));
    },
    async get(orgId, id) {
      return this.getBySk(orgId, `${prefix}#${id}`);
    },
    async put(orgId, entity, extraKeys = {}) {
      assertOrg(orgId);
      if (entity.orgId && entity.orgId !== orgId) throw new Error('Entity orgId mismatch');
      const item = { ...entity, orgId, PK: keys.orgPk(orgId), SK: skOf(entity), ...extraKeys };
      await getStore().put(item);
      return strip(item);
    },
    async remove(orgId, entity) {
      assertOrg(orgId);
      await getStore().delete(keys.orgPk(orgId), skOf(entity));
    },
  };
}

export const repos = {
  documents: createOrgRepository('DOC'),
  chunks: createOrgRepository('CHUNK', (c) => `CHUNK#${c.documentId}#${String(c.index).padStart(4, '0')}`),
  conversations: createOrgRepository('CONV', (c) => `CONV#${c.userId}#${c.id}`),
  checklists: createOrgRepository('CHECKLIST'),
  tasks: createOrgRepository('TASK', (t) => `TASK#${t.checklistId}#${t.id}`),
  vendors: createOrgRepository('VENDOR'),
  engagements: createOrgRepository('ENGAGEMENT', (e) => `ENGAGEMENT#${e.vendorId}#${e.id}`),
  events: createOrgRepository('EVENT'),
  templates: createOrgRepository('TEMPLATE'),
  transitions: createOrgRepository('TRANSITION'),
  audit: createOrgRepository('AUDIT', (a) => `AUDIT#${a.createdAt}#${a.id}`),
};
