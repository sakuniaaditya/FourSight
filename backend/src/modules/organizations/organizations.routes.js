import { Router } from 'express';
import { asyncHandler as h } from '../../middleware/errorHandler.js';
import { requirePermission as perm } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as ctrl from './organizations.controller.js';
import { addMemberSchema, createTransitionSchema, updateMemberSchema, updateOrgSchema } from './organizations.model.js';

/** Routes mounted at /api/orgs/:orgId (tenant guard already applied). */
const router = Router({ mergeParams: true });

router.get('/', perm('org:read'), h(ctrl.get));
router.patch('/', perm('org:manage'), validate(updateOrgSchema), h(ctrl.update));

router.get('/members', perm('members:read'), h(ctrl.listMembers));
router.post('/members', perm('members:manage'), validate(addMemberSchema), h(ctrl.addMember));
router.patch('/members/:userId', perm('members:manage'), validate(updateMemberSchema), h(ctrl.updateMember));
router.delete('/members/:userId', perm('members:manage'), h(ctrl.removeMember));
router.delete('/invites/:email', perm('members:manage'), h(ctrl.removeInvite));

router.get('/transitions', perm('members:read'), h(ctrl.listTransitions));
router.post('/transitions', perm('transitions:manage'), validate(createTransitionSchema), h(ctrl.createTransition));
router.post('/transitions/:transitionId/complete', perm('transitions:manage'), h(ctrl.completeTransition));

router.get('/audit', perm('audit:read'), h(ctrl.audit));

export default router;
