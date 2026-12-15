import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { authRouter, profileRouter } from './core/auth/auth.routes.js';
import { config } from './core/config.js';
import { db } from './core/db.js';
import { logger } from './core/logger.js';
import { notificationsRouter } from './core/notifications/notifications.routes.js';
import { ROLES } from './core/roles.js';
import { authenticate } from './middleware/authenticate.js';
import { authorize } from './middleware/authorize.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { ordersRouter } from './orders/index.js';

export async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  if (!config.isTest) app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/v1/health' } }));

  // Shows whether the server is up and can reach the database.
  app.get('/api/v1/health', async (_req, res) => {
    try {
      await db.query('select 1');
      res.json({ status: 'ok', database: 'connected', devSimulator: config.devSimulator });
    } catch (err) {
      logger.error({ err }, 'Health check: database is not reachable');
      res.status(503).json({ status: 'error', database: 'not reachable' });
    }
  });

  app.use('/api/v1', apiLimiter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/me', profileRouter);
  app.use('/api/v1/notifications', notificationsRouter);

  // Other modules mount their routers here with their own role, for example:
  // app.use('/api/v1/fleet', authenticate, authorize(ROLES.FLEET_MANAGER), fleetRouter);

  // Order Management Module: every route needs a signed-in Order Manager.
  app.use('/api/v1', authenticate, authorize(ROLES.ORDER_MANAGER), ordersRouter);

  // Development only: plays Warehouse, the mobile app and Finance (see src/dev).
  if (config.devSimulator) {
    const { devRouter } = await import('./dev/dev.routes.js');
    app.use('/api/v1/dev/simulate', authenticate, authorize(ROLES.ORDER_MANAGER), devRouter);
    logger.warn('The development simulator is ON at /api/v1/dev/simulate.');
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
