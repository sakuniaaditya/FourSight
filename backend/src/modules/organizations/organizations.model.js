import { z } from 'zod';
import { ROLES } from '../../security/permissions.js';

export const createOrgSchema = z.object({
  name: z.string().trim().min(3).max(100),
  university: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional().default(''),
  category: z.enum(['technical', 'cultural', 'sports', 'literary', 'social', 'other']).default('other'),
});

export const updateOrgSchema = createOrgSchema.partial().extend({
  academicYear: z.string().trim().regex(/^\d{4}-\d{2}$/, 'Format YYYY-YY').optional(),
  settings: z
    .object({
      defaultDocumentVisibility: z.enum(['all', 'leadership', 'finance', 'executive']).optional(),
      aiAnswersRequireCitations: z.boolean().optional(),
      handoverDeadlineDays: z.number().int().min(7).max(120).optional(),
    })
    .optional(),
});

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(ROLES),
  leadershipStatus: z.enum(['current', 'incoming', 'outgoing']).default('current'),
});

export const updateMemberSchema = z
  .object({
    role: z.enum(ROLES).optional(),
    leadershipStatus: z.enum(['current', 'incoming', 'outgoing']).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const createTransitionSchema = z.object({
  role: z.enum(ROLES.filter((r) => r !== 'member')),
  outgoingUserId: z.string().min(3).max(64),
  incomingUserId: z.string().min(3).max(64),
  handoverDate: z.string().date(),
  notes: z.string().trim().max(1000).optional().default(''),
});
