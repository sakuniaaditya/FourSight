import { Router } from 'express';
import multer from 'multer';
import { config } from '../../config/env.js';
import { asyncHandler as h } from '../../middleware/errorHandler.js';
import { requirePermission as perm } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as ctrl from './documents.controller.js';
import { listDocumentsQuery, updateDocumentSchema } from './documents.model.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1, fields: 10 },
});

const router = Router({ mergeParams: true });

router.get('/', perm('documents:read'), validate(listDocumentsQuery, 'query'), h(ctrl.list));
router.get('/stats', perm('documents:read'), h(ctrl.stats));
router.post('/', perm('documents:upload'), upload.single('file'), h(ctrl.upload));
router.get('/:docId', perm('documents:read'), h(ctrl.get));
router.get('/:docId/download', perm('documents:read'), h(ctrl.download));
router.patch('/:docId', perm('documents:upload'), validate(updateDocumentSchema), h(ctrl.update));
router.delete('/:docId', perm('documents:delete'), h(ctrl.remove));

export default router;
