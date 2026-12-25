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
import { catalogRouter } from './modules/catalog/catalog.routes.js';
import { coursesRouter } from './modules/courses/courses.routes.js';
import { teachersRouter } from './modules/teachers/teachers.routes.js';
import { studentsRouter } from './modules/students/students.routes.js';
import { accountsRouter } from './modules/accounts/accounts.routes.js';
import { registrationsRouter, publicRegistrationsRouter } from './modules/registrations/registrations.routes.js';
import { publicRouter } from './modules/public/public.routes.js';
import { classesRouter } from './modules/classes/classes.routes.js';
import { settingsRouter } from './modules/settings/settings.routes.js';
import { statsRouter } from './modules/stats/stats.routes.js';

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
  api.use(accountsRouter); // API-04..06
  api.use(catalogRouter); // API-07..09
  api.use(coursesRouter); // API-10..13
  api.use(teachersRouter); // API-14..16
  api.use(studentsRouter); // API-23..26
  api.use(classesRouter); // API-17..22
  api.use(publicRouter); // API-27..30
  api.use(registrationsRouter); // API-31, 33..37
  api.use(publicRegistrationsRouter); // API-32
  api.use(settingsRouter); // API-44, 45
  api.use(statsRouter); // API-46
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
