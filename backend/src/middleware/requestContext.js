import crypto from 'node:crypto';
import { logger } from '../lib/logger.js';

export function requestContext(req, res, next) {
  req.id = req.headers['x-request-id']?.toString().slice(0, 64) || crypto.randomUUID();
  res.setHeader('x-request-id', req.id);
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    logger.info('http_request', {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      durationMs: Number(process.hrtime.bigint() - start) / 1e6,
      userId: req.user?.id,
      orgId: req.org?.id,
    });
  });
  next();
}
