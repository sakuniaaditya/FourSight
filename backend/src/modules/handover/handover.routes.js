import { Router } from 'express';
import { asyncHandler as h } from '../../middleware/errorHandler.js';
import { requirePermission as perm } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { recordAudit } from '../audit/audit.service.js';
import * as service from './handover.service.js';
import { createChecklistSchema, generateSchema, taskInputSchema, updateTaskSchema } from './handover.model.js';

const router = Router({ mergeParams: true });

router.get('/overview', perm('handover:read'), h(async (req, res) => res.json(await service.overview(req.org.id))));
router.get('/missing', perm('handover:read'), h(async (req, res) => res.json({ items: await service.detectMissingInformation(req.org) })));

router.post(
  '/generate',
  perm('handover:manage'),
  validate(generateSchema),
  h(async (req, res) => {
    const out = await service.generateSuggestions(req.org, req.membership, req.body);
    await recordAudit(req, 'handover.ai_generated', { targetType: 'checklist', summary: `${req.body.role}: ${out.suggestions.length} suggestions` });
    res.json(out);
  }),
);

router.get('/checklists', perm('handover:read'), h(async (req, res) => res.json({ items: await service.listChecklists(req.org.id) })));
router.post(
  '/checklists',
  perm('handover:manage'),
  validate(createChecklistSchema),
  h(async (req, res) => {
    const c = await service.createChecklist(req.org.id, req.user.id, req.body);
    await recordAudit(req, 'handover.checklist_created', { targetType: 'checklist', targetId: c.id, summary: c.title });
    res.status(201).json(c);
  }),
);
router.get('/checklists/:id', perm('handover:read'), h(async (req, res) => res.json(await service.getChecklist(req.org.id, req.params.id))));
router.delete(
  '/checklists/:id',
  perm('handover:manage'),
  h(async (req, res) => {
    const c = await service.deleteChecklist(req.org.id, req.params.id);
    await recordAudit(req, 'handover.checklist_deleted', { targetType: 'checklist', targetId: c.id, summary: c.title });
    res.status(204).end();
  }),
);

router.post(
  '/checklists/:id/tasks',
  perm('handover:manage'),
  validate(taskInputSchema),
  h(async (req, res) => res.status(201).json(await service.addTask(req.org.id, req.params.id, req.body))),
);
router.patch(
  '/checklists/:id/tasks/:taskId',
  perm('handover:task:update'),
  validate(updateTaskSchema),
  h(async (req, res) => {
    const t = await service.updateTask(req.org.id, req.membership, req.user.id, req.params.id, req.params.taskId, req.body);
    if ('assigneeId' in req.body) {
      await recordAudit(req, 'handover.task_assigned', { targetType: 'task', targetId: t.id, summary: `${t.title} → ${t.assigneeId || 'unassigned'}` });
    }
    res.json(t);
  }),
);
router.delete(
  '/checklists/:id/tasks/:taskId',
  perm('handover:manage'),
  h(async (req, res) => {
    await service.deleteTask(req.org.id, req.params.id, req.params.taskId);
    res.status(204).end();
  }),
);

export default router;
