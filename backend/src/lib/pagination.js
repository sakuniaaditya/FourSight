import { z } from 'zod';

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export function paginate(items, { page = 1, pageSize = 20 } = {}) {
  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function matchesText(haystackParts, q) {
  if (!q) return true;
  const needle = q.toLowerCase();
  return haystackParts.filter(Boolean).some((p) => String(p).toLowerCase().includes(needle));
}
