import { z } from 'zod';
import { CATEGORIES } from './processing.js';

const csv = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (Array.isArray(v) ? v : v ? v.split(',') : []).map((s) => s.trim()).filter(Boolean).slice(0, 10));

export const uploadMetaSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  category: z.enum(['auto', ...CATEGORIES]).default('auto'),
  visibility: z.enum(['all', 'leadership', 'finance', 'executive']).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  eventId: z.string().max(64).optional(),
  tags: csv,
});

export const listDocumentsQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(CATEGORIES).optional(),
  visibility: z.enum(['all', 'leadership', 'finance', 'executive']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateDocumentSchema = z
  .object({
    title: z.string().trim().min(2).max(140).optional(),
    category: z.enum(CATEGORIES).optional(),
    visibility: z.enum(['all', 'leadership', 'finance', 'executive']).optional(),
    tags: csv,
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined && !(Array.isArray(x) && !x.length)), 'Nothing to update');
