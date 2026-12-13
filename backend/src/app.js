import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config/env.js';
import { requestContext } from './middleware/requestContext.js';
import { errorHandler, notFoundHandler, asyncHandler } from './middleware/errorHandler.js';
import { authenticate, requireOrgMember } from './middleware/auth.js';
import { validate } from './middleware/validate.js';
import authRoutes from './modules/auth/auth.routes.js';
import orgRoutes from './modules/organizations/organizations.routes.js';
import documentRoutes from './modules/documents/documents.routes.js';
import knowledgeRoutes from './modules/knowledge/knowledge.routes.js';
import handoverRoutes from './modules/handover/handover.routes.js';
import vendorRoutes from './modules/vendors/vendors.routes.js';
import eventRoutes from './modules/events/events.routes.js';
import analyticsRoutes from './modules/analytics/analytics.routes.js';
import * as orgCtrl from './modules/organizations/organizations.controller.js';
import { createOrgSchema } from './modules/organizations/organizations.model.js';
import { apiDocs } from './docs/openapi.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestContext);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)),
      credentials: false,
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: '256kb' }));
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      limit: config.isTest ? 10000 : 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
    }),
  );

  app.get('/api/health', (_req, res) =>
    res.json({ status: 'ok', mode: config.APP_MODE, aiProvider: config.aiProvider, time: new Date().toISOString() }),
  );
  app.get('/api/docs', (_req, res) => res.json(apiDocs));

  app.use('/api/auth', authRoutes);

  // Everything below requires a verified identity.
  app.post('/api/orgs', authenticate, validate(createOrgSchema), asyncHandler(orgCtrl.create));

  // Tenant-scoped API: authenticate → membership check → per-route permission.
  const tenant = express.Router({ mergeParams: true });
  tenant.use('/documents', documentRoutes);
  tenant.use('/ai', knowledgeRoutes);
  tenant.use('/handover', handoverRoutes);
  tenant.use('/vendors', vendorRoutes);
  tenant.use('/events', eventRoutes);
  tenant.use('/analytics', analyticsRoutes);
  tenant.use('/', orgRoutes);
  app.use('/api/orgs/:orgId', authenticate, requireOrgMember, tenant);

  // Optional: serve the built SPA from the same origin (single free web service, no CORS needed).
  if (config.SERVE_FRONTEND) {
    const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api(\/|$)).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
