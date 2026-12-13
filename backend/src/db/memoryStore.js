import fs from 'node:fs';
import path from 'node:path';

/**
 * In-memory implementation of the single-table store, mirroring DynamoDB semantics
 * (PK/SK + one GSI). Optionally persists to a JSON file so the local demo survives restarts.
 */
export function createMemoryStore({ persistFile } = {}) {
  /** @type {Map<string, Map<string, object>>} */
  let partitions = new Map();
  let timer = null;

  if (persistFile && fs.existsSync(persistFile)) {
    try {
      const raw = JSON.parse(fs.readFileSync(persistFile, 'utf8'));
      for (const item of raw.items || []) {
        if (!partitions.has(item.PK)) partitions.set(item.PK, new Map());
        partitions.get(item.PK).set(item.SK, item);
      }
    } catch {
      partitions = new Map();
    }
  }

  function schedulePersist() {
    if (!persistFile) return;
    clearTimeout(timer);
    timer = setTimeout(flush, 150);
    timer.unref?.();
  }

  function flush() {
    if (!persistFile) return;
    fs.mkdirSync(path.dirname(persistFile), { recursive: true });
    const items = [...partitions.values()].flatMap((m) => [...m.values()]);
    fs.writeFileSync(persistFile, JSON.stringify({ items }));
  }

  const clone = (o) => (o ? structuredClone(o) : null);

  return {
    kind: 'memory',
    async get(PK, SK) {
      return clone(partitions.get(PK)?.get(SK));
    },
    async put(item) {
      if (!item.PK || !item.SK) throw new Error('Item requires PK and SK');
      if (!partitions.has(item.PK)) partitions.set(item.PK, new Map());
      partitions.get(item.PK).set(item.SK, clone(item));
      schedulePersist();
      return clone(item);
    },
    async putIfAbsent(item) {
      if (partitions.get(item.PK)?.has(item.SK)) return false;
      await this.put(item);
      return true;
    },
    async delete(PK, SK) {
      partitions.get(PK)?.delete(SK);
      schedulePersist();
    },
    async query(PK, skPrefix = '') {
      const part = partitions.get(PK);
      if (!part) return [];
      return [...part.values()]
        .filter((i) => i.SK.startsWith(skPrefix))
        .sort((a, b) => a.SK.localeCompare(b.SK))
        .map(clone);
    },
    async queryGsi1(GSI1PK, skPrefix = '') {
      const out = [];
      for (const part of partitions.values()) {
        for (const i of part.values()) {
          if (i.GSI1PK === GSI1PK && (i.GSI1SK || '').startsWith(skPrefix)) out.push(clone(i));
        }
      }
      return out.sort((a, b) => (a.GSI1SK || '').localeCompare(b.GSI1SK || ''));
    },
    async clear() {
      partitions = new Map();
      schedulePersist();
    },
    async isEmpty() {
      return partitions.size === 0;
    },
    flush,
  };
}
