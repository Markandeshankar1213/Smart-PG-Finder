import crypto from 'node:crypto';

function parseSentryDsn(dsn) {
  if (!dsn) return null;
  try {
    const url = new URL(dsn);
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\/+/, '');
    if (!publicKey || !projectId) return null;
    return {
      endpoint: `${url.protocol}//${url.host}/api/${projectId}/store/`,
      authHeader: `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=smartpg-node/1.0`,
    };
  } catch {
    return null;
  }
}

const sentryConfig = parseSentryDsn(process.env.SENTRY_DSN);

export function logInfo(message, meta = {}) {
  if (process.env.NODE_ENV === 'test') return;
  console.log(JSON.stringify({ level: 'info', ts: new Date().toISOString(), message, ...meta }));
}

export function logError(message, err, meta = {}) {
  if (process.env.NODE_ENV === 'test') return;
  console.error(
    JSON.stringify({
      level: 'error',
      ts: new Date().toISOString(),
      message,
      error: err?.message || String(err),
      ...meta,
    })
  );
}

/**
 * Reports unhandled 5xx errors to structured logs and optionally to Sentry via HTTPS store API.
 */
export async function reportError(err, context = {}) {
  logError(err?.message || 'Unhandled server error', err, context);
  if (!sentryConfig || process.env.NODE_ENV === 'test') return;

  try {
    const event = {
      event_id: crypto.randomUUID().replace(/-/g, ''),
      timestamp: Math.floor(Date.now() / 1000),
      level: 'error',
      platform: 'node',
      environment: process.env.NODE_ENV || 'production',
      message: err?.message || 'Unhandled server error',
      exception: {
        values: [
          {
            type: err?.name || 'Error',
            value: err?.message || String(err),
          },
        ],
      },
      extra: context,
    };

    await fetch(sentryConfig.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sentry-Auth': sentryConfig.authHeader,
      },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Telemetry failures must never impact request handling
  }
}
