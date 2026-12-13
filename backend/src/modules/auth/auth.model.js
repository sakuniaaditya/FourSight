import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
});

export const confirmSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().trim().min(4).max(10),
});

export const demoLoginSchema = z.object({
  persona: z.enum(['incoming_president', 'outgoing_president', 'secretary', 'treasurer', 'member']).default('incoming_president'),
});
