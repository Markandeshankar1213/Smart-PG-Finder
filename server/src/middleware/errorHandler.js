import { reportError } from '../utils/logger.js';

export class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(err, _req, res, _next) {
  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    if (fields.includes('visitDate') && fields.includes('timeSlot')) {
      return res.status(409).json({
        message: 'This 30-minute visit slot is already booked. Please choose another slot.',
      });
    }
    if (fields.includes('propertyId') && fields.includes('tenantId')) {
      return res.status(409).json({
        message: 'You have already submitted a review for this property.',
      });
    }
    if (fields.includes('email')) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
      });
    }
    return res.status(409).json({ message: 'Duplicate record conflict.' });
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: messages.join(', ') });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid identifier for ${err.path}` });
  }

  if (err.name === 'MulterError') {
    return res.status(400).json({ message: `Upload error: ${err.message}` });
  }

  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    reportError(err, { path: _req?.originalUrl, method: _req?.method }).catch(() => {});
  }
  res.status(statusCode).json({
    message: err.message || 'Internal server error',
  });
}
