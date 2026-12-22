import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import fs from 'node:fs';
import YAML from 'yaml';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { query } from './db/pool.js';
import { errorHandler, notFoundHandler } from './common/errors.js';
import { authRouter } from './modules/auth/auth.routes.js';

export function createApp() {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: env.corsOrigins }));
  app.use(express.json({ limit: '100kb' }));
  // Không ghi query string vào log để tránh lộ SĐT (NFR-03)
  morgan.token('path-only', (req) => req.originalUrl.split('?')[0]);
  if (process.env.NODE_ENV !== 'test') app.use(morgan(':method :path-only :status :response-time ms'));

  const api = express.Router();
  api.get('/health', (req, res) => res.json({ status: 'ok' }));
  api.get('/health/db', async (req, res) => {
    await query('SELECT 1');
    res.json({ status: 'ok', database: 'ok' });
  });

  api.use(authRouter); // API-01..03
  // Tuần 5–6: api.use(accountsRouter); api.use(catalogRouter); ... api.use('/agent', agentRouter);

  if (fs.existsSync(env.openapiPath)) {
    const spec = YAML.parse(fs.readFileSync(env.openapiPath, 'utf8'));
    api.use('/docs', swaggerUi.serve, swaggerUi.setup(spec)); // Swagger UI: /api/v1/docs
  }

  app.use('/api/v1', api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
