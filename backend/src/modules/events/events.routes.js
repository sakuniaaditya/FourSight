import { Router } from 'express';
import { asyncHandler as h } from '../../middleware/errorHandler.js';
import { requirePermission as perm } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { recordAudit } from '../audit/audit.service.js';
import * as service from './events.service.js';
import { eventSchema, instantiateSchema, listEventsQuery, templateSchema, updateEventSchema } from './events.model.js';

const router = Router({ mergeParams: true });

// Templates (declared before /:id).
router.get('/templates', perm('events:read'), h(async (req, res) => res.json({ items: await service.listTemplates(req.org.id) })));
router.post('/templates', perm('events:write'), validate(templateSchema), h(async (req, res) => res.status(201).json(await service.createTemplate(req.org.id, req.user.id, req.body))));
router.post(
  '/templates/:templateId/instantiate',
  perm('events:write'),
  validate(instantiateSchema),
  h(async (req, res) => {
    const e = await service.instantiateTemplate(req.org.id, req.user.id, req.params.templateId, req.body);
    await recordAudit(req, 'event.created_from_template', { targetType: 'event', targetId: e.id, summary: e.name });
    res.status(201).json(e);
  }),
);

router.get('/', perm('events:read'), validate(listEventsQuery, 'query'), h(async (req, res) => res.json(await service.listEvents(req.org.id, req.membership, req.validatedQuery))));
router.post(
  '/',
  perm('events:write'),
  validate(eventSchema),
  h(async (req, res) => {
    const e = await service.createEvent(req.org.id, req.user.id, req.body);
    await recordAudit(req, 'event.created', { targetType: 'event', targetId: e.id, summary: e.name });
    res.status(201).json(e);
  }),
);
router.get('/:id', perm('events:read'), h(async (req, res) => res.json(await service.getEvent(req.org.id, req.membership, req.params.id))));
router.patch('/:id', perm('events:write'), validate(updateEventSchema), h(async (req, res) => res.json(await service.updateEvent(req.org.id, req.params.id, req.body))));
router.delete(
  '/:id',
  perm('events:write'),
  h(async (req, res) => {
    const e = await service.deleteEvent(req.org.id, req.params.id);
    await recordAudit(req, 'event.deleted', { targetType: 'event', targetId: e.id, summary: e.name });
    res.status(204).end();
  }),
);
router.post('/:id/template', perm('events:write'), h(async (req, res) => res.status(201).json(await service.templateFromEvent(req.org.id, req.user.id, req.params.id))));

export default router;
