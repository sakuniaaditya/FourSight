import { Router } from 'express';
import { asyncHandler as h } from '../../middleware/errorHandler.js';
import { requirePermission as perm } from '../../middleware/auth.js';
import { overview } from './analytics.service.js';

const router = Router({ mergeParams: true });

router.get('/overview', perm('analytics:read'), h(async (req, res) => res.json(await overview(req.org, req.membership))));

export default router;
