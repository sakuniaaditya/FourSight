import multer from 'multer';
import { AppError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` } });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: { code: err.code, message: err.message }, requestId: req.id });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body too large' } });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Malformed JSON body' } });
  }
  if (err instanceof AppError) {
    if (err.status >= 500) logger.error('app_error', { err, requestId: req.id });
    return res
      .status(err.status)
      .json({ error: { code: err.code, message: err.message, details: err.details }, requestId: req.id });
  }
  logger.error('unhandled_error', { err, requestId: req.id, path: req.path });
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' }, requestId: req.id });
}

/** Wrap async controllers so rejections reach the error handler. */
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
