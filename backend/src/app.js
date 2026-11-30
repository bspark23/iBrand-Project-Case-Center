// Builds the Express app: middleware first, then the routes of each module.
// Each module has its own folder under src/modules/ with a short list of endpoints at the top.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';

import { config } from './config.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import healthRoutes from './modules/health/health.routes.js';
import bootstrapRoutes from './modules/bootstrap/bootstrap.routes.js';
import clientRoutes from './modules/clients/clients.routes.js';
import projectRoutes from './modules/projects/projects.routes.js';
import taskRoutes from './modules/tasks/tasks.routes.js';
import teamRoutes from './modules/team/team.routes.js';
import equipmentRoutes from './modules/equipment/equipment.routes.js';
import mediaRoutes from './modules/media/media.routes.js';
import shareRoutes from './modules/shares/shares.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const openapiPath = path.join(__dirname, '..', 'openapi.yaml');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // 15 MB covers an 8 MB file sent as base64 text (see media.routes.js).
  app.use(express.json({ limit: '15mb' }));

  // API contract, readable in the browser at /api/docs
  const openapi = YAML.parse(fs.readFileSync(openapiPath, 'utf8'));
  app.get('/api/openapi.json', (req, res) => res.json(openapi));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));

  // Uploaded files (images, videos, PDFs). Names are random, so they can't be guessed.
  fs.mkdirSync(config.uploadDir, { recursive: true });
  app.use('/uploads', express.static(config.uploadDir));

  app.use('/api/health', healthRoutes);
  app.use('/api/bootstrap', bootstrapRoutes);
  app.use('/api/clients', clientRoutes);
  // These routers hold several modules' endpoints, so they are mounted at /api.
  app.use('/api', projectRoutes);
  app.use('/api', taskRoutes);
  app.use('/api', teamRoutes);
  app.use('/api', equipmentRoutes);
  app.use('/api', mediaRoutes);
  app.use('/api', shareRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
