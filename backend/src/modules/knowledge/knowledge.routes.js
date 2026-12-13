import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../../config/env.js';
import { asyncHandler as h } from '../../middleware/errorHandler.js';
import { requirePermission as perm } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { recordAudit } from '../audit/audit.service.js';
import * as service from './knowledge.service.js';

const router = Router({ mergeParams: true });

// Bound LLM spend per user.
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.isTest ? 1000 : 20,
  keyGenerator: (req) => `user:${req.user.id}`, // authenticate() always runs first
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many questions — please wait a minute' } },
});

router.post(
  '/ask',
  perm('ai:ask'),
  aiLimiter,
  validate(service.askSchema),
  h(async (req, res) => {
    const out = await service.ask({ org: req.org, user: req.user, membership: req.membership, ...req.body });
    await recordAudit(req, 'ai.query', {
      targetType: 'conversation',
      targetId: out.conversationId,
      summary: `${out.citations.length} citations, confidence=${out.confidence}`,
    });
    res.json(out);
  }),
);

router.get('/suggestions', perm('ai:ask'), (_req, res) => res.json({ items: service.SUGGESTED_QUESTIONS }));
router.get('/conversations', perm('ai:ask'), h(async (req, res) => res.json({ items: await service.listConversations(req.org.id, req.user.id) })));
router.get('/conversations/:id', perm('ai:ask'), h(async (req, res) => res.json(await service.getConversation(req.org.id, req.user.id, req.params.id))));
router.delete(
  '/conversations/:id',
  perm('ai:ask'),
  h(async (req, res) => {
    await service.deleteConversation(req.org.id, req.user.id, req.params.id);
    res.status(204).end();
  }),
);

export default router;
