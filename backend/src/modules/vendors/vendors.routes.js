import { Router } from 'express';
import { asyncHandler as h } from '../../middleware/errorHandler.js';
import { requirePermission as perm } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { recordAudit } from '../audit/audit.service.js';
import * as service from './vendors.service.js';
import { engagementSchema, listVendorsQuery, updateVendorSchema, vendorSchema } from './vendors.model.js';

const router = Router({ mergeParams: true });

router.get('/', perm('vendors:read'), validate(listVendorsQuery, 'query'), h(async (req, res) => res.json(await service.listVendors(req.org.id, req.validatedQuery))));
router.get('/stats', perm('vendors:read'), h(async (req, res) => res.json(await service.vendorStats(req.org.id))));
router.post(
  '/',
  perm('vendors:write'),
  validate(vendorSchema),
  h(async (req, res) => {
    const v = await service.createVendor(req.org.id, req.user.id, req.body);
    await recordAudit(req, 'vendor.created', { targetType: 'vendor', targetId: v.id, summary: v.name });
    res.status(201).json(v);
  }),
);
router.get('/:id', perm('vendors:read'), h(async (req, res) => res.json(await service.getVendor(req.org.id, req.params.id))));
router.patch(
  '/:id',
  perm('vendors:write'),
  validate(updateVendorSchema),
  h(async (req, res) => {
    const v = await service.updateVendor(req.org.id, req.params.id, req.body);
    await recordAudit(req, 'vendor.updated', { targetType: 'vendor', targetId: v.id, summary: Object.keys(req.body).join(', ') });
    res.json(v);
  }),
);
router.delete(
  '/:id',
  perm('vendors:delete'),
  h(async (req, res) => {
    const v = await service.deleteVendor(req.org.id, req.params.id);
    await recordAudit(req, 'vendor.deleted', { targetType: 'vendor', targetId: v.id, summary: v.name });
    res.status(204).end();
  }),
);
router.post(
  '/:id/engagements',
  perm('vendors:write'),
  validate(engagementSchema),
  h(async (req, res) => res.status(201).json(await service.addEngagement(req.org.id, req.params.id, req.user.id, req.body))),
);
router.delete(
  '/:id/engagements/:engagementId',
  perm('vendors:write'),
  h(async (req, res) => {
    await service.deleteEngagement(req.org.id, req.params.id, req.params.engagementId);
    res.status(204).end();
  }),
);

export default router;
