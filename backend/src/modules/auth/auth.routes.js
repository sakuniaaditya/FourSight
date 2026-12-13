import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../../config/env.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as ctrl from './auth.controller.js';
import { confirmSchema, demoLoginSchema, loginSchema, registerSchema } from './auth.model.js';

const router = Router();

// Brute-force protection on credential endpoints.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.isTest ? 1000 : 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } },
});

router.post('/register', authLimiter, validate(registerSchema), asyncHandler(ctrl.register));
router.post('/confirm', authLimiter, validate(confirmSchema), asyncHandler(ctrl.confirm));
router.post('/login', authLimiter, validate(loginSchema), asyncHandler(ctrl.login));
router.post('/demo', authLimiter, validate(demoLoginSchema), asyncHandler(ctrl.demoLogin));
router.get('/me', authenticate, asyncHandler(ctrl.me));

export default router;
