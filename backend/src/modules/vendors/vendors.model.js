import { z } from 'zod';

export const VENDOR_CATEGORIES = [
  'sound_lighting',
  'catering',
  'decor',
  'printing',
  'photography',
  'venue',
  'transport',
  'merchandise',
  'technology',
  'corporate',
  'media',
  'other',
];

const list = z.array(z.string().trim().min(1).max(60)).max(20).default([]);
const phone = z.string().trim().regex(/^[+\d][\d\s-]{6,20}$/, 'Invalid phone number');

export const vendorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.enum(['vendor', 'sponsor']),
  category: z.enum(VENDOR_CATEGORIES),
  contactName: z.string().trim().max(100).optional().default(''),
  contactEmail: z.string().trim().toLowerCase().email().max(254).optional().or(z.literal('')).default(''),
  contactPhone: phone.optional().or(z.literal('')).default(''),
  website: z.string().trim().url().max(200).optional().or(z.literal('')).default(''),
  services: list,
  pricingNotes: z.string().trim().max(1000).optional().default(''),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  status: z.enum(['active', 'inactive', 'do_not_use']).default('active'),
  tags: list,
  notes: z.string().trim().max(4000).optional().default(''),
  contractEnd: z.string().date().nullable().optional(),
  relationshipOwnerRole: z.enum(['president', 'vice_president', 'secretary', 'treasurer', 'event_lead']).default('event_lead'),
});

export const updateVendorSchema = vendorSchema.partial().refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const engagementSchema = z.object({
  eventId: z.string().max(64).nullable().optional(),
  eventName: z.string().trim().min(2).max(140),
  date: z.string().date(),
  kind: z.enum(['service', 'sponsorship']),
  amount: z.number().min(0).max(100000000).default(0),
  description: z.string().trim().max(2000).optional().default(''),
  outcome: z.string().trim().max(2000).optional().default(''),
  rating: z.number().int().min(1).max(5).nullable().optional(),
});

export const listVendorsQuery = z.object({
  q: z.string().trim().max(100).optional(),
  type: z.enum(['vendor', 'sponsor']).optional(),
  category: z.enum(VENDOR_CATEGORIES).optional(),
  status: z.enum(['active', 'inactive', 'do_not_use']).optional(),
  sort: z.enum(['name', 'recent', 'rating', 'spend']).default('name'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});
