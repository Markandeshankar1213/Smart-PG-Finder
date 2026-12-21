import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { UPLOADS_DIR } from './services/uploadService.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import propertyRoutes from './routes/propertyRoutes.js';
import visitRoutes from './routes/visitRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import alertRoutes from './routes/alertRoutes.js';
import roommateRoutes from './routes/roommateRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import trustRoutes from './routes/trustRoutes.js';
import { isDistributedCacheEnabled } from './utils/cache.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim());

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        callback(null, true);
      },
      credentials: true,
    })
  );

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: process.env.NODE_ENV === 'test' ? 2000 : 400,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use(
    express.json({
      limit: '5mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'smart-pg-api',
      features: {
        email: Boolean(
          process.env.BREVO_API_KEY ||
            process.env.RESEND_API_KEY ||
            (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
        ),
        cloudinary: Boolean(
          process.env.CLOUDINARY_CLOUD_NAME &&
            process.env.CLOUDINARY_API_KEY &&
            process.env.CLOUDINARY_API_SECRET
        ),
        googleAuth: Boolean(process.env.GOOGLE_CLIENT_ID),
        payments: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        distributedCache: isDistributedCacheEnabled(),
        errorTracking: Boolean(process.env.SENTRY_DSN),
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/properties', propertyRoutes);
  app.use('/api/visits', visitRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/roommates', roommateRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/trust', trustRoutes);

  app.use((_req, res) => {
    res.status(404).json({ message: 'API route not found' });
  });

  app.use(errorHandler);
  return app;
}
