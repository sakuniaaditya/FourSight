import { z } from 'zod';

const budgetLine = z.object({
  item: z.string().trim().min(1).max(120),
  planned: z.number().min(0).max(1e8),
  actual: z.number().min(0).max(1e8).default(0),
});

export const eventSchema = z.object({
  name: z.string().trim().min(2).max(140),
  edition: z.string().trim().max(40).optional().default(''),
  type: z.enum(['fest', 'hackathon', 'workshop', 'competition', 'cultural', 'outreach', 'other']),
  status: z.enum(['planned', 'completed', 'cancelled']).default('planned'),
  startDate: z.string().date(),
  endDate: z.string().date().optional(),
  venue: z.string().trim().max(140).optional().default(''),
  attendance: z.number().int().min(0).max(1e6).nullable().optional(),
  leadRole: z.enum(['president', 'vice_president', 'secretary', 'treasurer', 'event_lead']).default('event_lead'),
  summary: z.string().trim().max(4000).optional().default(''),
  budget: z.object({ lines: z.array(budgetLine).max(50).default([]) }).optional().default({ lines: [] }),
  procedures: z.array(z.string().trim().min(2).max(400)).max(40).default([]),
  lessons: z
    .array(z.object({ text: z.string().trim().min(2).max(600), type: z.enum(['went_well', 'improve']) }))
    .max(40)
    .default([]),
  vendorIds: z.array(z.string().max(64)).max(30).default([]),
  reportDocumentId: z.string().max(64).nullable().optional(),
});

export const updateEventSchema = eventSchema.partial().refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const templateSchema = z.object({
  name: z.string().trim().min(2).max(140),
  type: z.enum(['fest', 'hackathon', 'workshop', 'competition', 'cultural', 'outreach', 'other']),
  description: z.string().trim().max(2000).optional().default(''),
  leadTimeWeeks: z.number().int().min(1).max(52).default(8),
  steps: z.array(z.object({ weeksBefore: z.number().int().min(0).max(52), task: z.string().trim().min(2).max(300) })).max(60).default([]),
  budgetLines: z.array(z.object({ item: z.string().trim().min(1).max(120), planned: z.number().min(0).max(1e8) })).max(50).default([]),
});

export const instantiateSchema = z.object({
  name: z.string().trim().min(2).max(140),
  startDate: z.string().date(),
});

export const listEventsQuery = z.object({
  q: z.string().trim().max(100).optional(),
  type: z.string().max(30).optional(),
  status: z.enum(['planned', 'completed', 'cancelled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
