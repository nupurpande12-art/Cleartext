import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  APP_VERSION,
  DEFAULT_API_CONFIG,
  DEFAULT_API_POLICY,
} from './src/lib/pii/defaults.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function buildAllowedOrigins(): Set<string> {
  const allowed = new Set<string>([
    `http://localhost:${PORT}`,
    `http://127.0.0.1:${PORT}`,
  ]);

  if (!IS_PRODUCTION) {
    allowed.add('http://localhost:3000');
    allowed.add('http://127.0.0.1:3000');
  }

  if (process.env.APP_URL) {
    try {
      allowed.add(new URL(process.env.APP_URL).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }

  if (process.env.ALLOWED_ORIGINS) {
    for (const raw of process.env.ALLOWED_ORIGINS.split(',')) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      try {
        allowed.add(new URL(trimmed).origin);
      } catch {
        // Ignore invalid origin entries
      }
    }
  }

  return allowed;
}

const ALLOWED_ORIGINS = buildAllowedOrigins();

function isOriginAllowed(req: Request, origin: string): boolean {
  if (ALLOWED_ORIGINS.has(origin)) {
    return true;
  }

  // Allow same-origin requests behind reverse proxies (e.g. Cloud Run / AI Studio preview)
  const forwardedHost = req.header('x-forwarded-host') || req.header('host');
  if (forwardedHost) {
    try {
      const parsedOrigin = new URL(origin);
      if (parsedOrigin.host === forwardedHost) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Global security headers (never blocks iframe preview while enforcing strict browser protections)
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
    );
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (IS_PRODUCTION || req.secure || req.header('x-forwarded-proto') === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Strict privacy & security middleware exclusively for /api/*
  // Intentionally no body parsers are mounted so user payloads are never parsed or logged.
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");

    // CORS handling
    const origin = req.header('origin');
    if (origin) {
      if (!isOriginAllowed(req, origin)) {
        res.status(403).json({
          error: 'Origin not allowed by CORS policy.',
        });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Accept');
      res.setHeader('Access-Control-Max-Age', '600');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    // Only read-only GET/HEAD methods are permitted on the minimal API
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD, OPTIONS');
      res.status(405).json({
        error: 'Method not allowed. Cleartext API provides read-only metadata endpoints only.',
      });
      return;
    }

    // Reject requests attempting to attach a payload body
    const contentLengthHeader = req.header('content-length');
    const transferEncoding = req.header('transfer-encoding');
    if (
      (contentLengthHeader && Number(contentLengthHeader) > 0) ||
      Boolean(transferEncoding)
    ) {
      res.status(400).json({
        error: 'Request bodies are not accepted. All text processing runs locally in the browser.',
      });
      return;
    }

    // Reject unexpected query parameters to ensure no user content is passed via URL
    if (Object.keys(req.query).length > 0) {
      res.status(400).json({
        error: 'Query parameters are not accepted on Cleartext metadata endpoints.',
      });
      return;
    }

    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'cleartext',
      version: APP_VERSION,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/config', (_req: Request, res: Response) => {
    res.status(200).json(DEFAULT_API_CONFIG);
  });

  app.get('/api/policy', (_req: Request, res: Response) => {
    res.status(200).json(DEFAULT_API_POLICY);
  });

  // Catch-all 404 for unknown API paths
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'Endpoint not found.',
    });
  });

  return app;
}

async function startServer() {
  const app = createApp();

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      app.get('*', (_req: Request, res: Response) => {
        res.status(503).send('Application build not found. Run npm run build first.');
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    // Log only non-sensitive server readiness message (never log user content or requests)
    console.log(`Cleartext server listening on http://0.0.0.0:${PORT} (v${APP_VERSION})`);
  });
}

// Start server only when executed directly (allows importing createApp in tests)
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().catch((err) => {
    console.error('Failed to start Cleartext server:', err instanceof Error ? err.message : 'Unknown error');
    process.exit(1);
  });
}
