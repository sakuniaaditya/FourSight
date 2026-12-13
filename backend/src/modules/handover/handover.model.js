import { z } from 'zod';
import { ROLES } from '../../security/permissions.js';

export const TASK_CATEGORIES = ['knowledge', 'access', 'finance', 'vendors', 'events', 'documents', 'admin'];

export const taskInputSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(2000).optional().default(''),
  category: z.enum(TASK_CATEGORIES).default('knowledge'),
  priority: z.enum(['high', 'medium', 'low']).default('medium'),
  assigneeId: z.string().max(64).nullable().optional(),
  dueDate: z.string().date().nullable().optional(),
  source: z
    .object({ documentId: z.string().max(64).optional(), title: z.string().max(200), type: z.string().max(40).optional() })
    .nullable()
    .optional(),
});

export const createChecklistSchema = z.object({
  title: z.string().trim().min(3).max(140),
  role: z.enum(ROLES),
  outgoingUserId: z.string().max(64).nullable().optional(),
  incomingUserId: z.string().max(64).nullable().optional(),
  transitionId: z.string().max(64).nullable().optional(),
  dueDate: z.string().date().nullable().optional(),
  aiGenerated: z.boolean().default(false),
  tasks: z.array(taskInputSchema).max(60).default([]),
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    category: z.enum(TASK_CATEGORIES).optional(),
    priority: z.enum(['high', 'medium', 'low']).optional(),
    status: z.enum(['todo', 'in_progress', 'done', 'blocked']).optional(),
    assigneeId: z.string().max(64).nullable().optional(),
    dueDate: z.string().date().nullable().optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const generateSchema = z.object({
  role: z.enum(ROLES),
  includeHistory: z.boolean().default(true),
});
