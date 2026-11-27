import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from './server.ts';

async function runBackendTests() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. GET /api/health
    const rHealth = await fetch(`${base}/api/health`);
    assert.equal(rHealth.status, 200);
    assert.equal(rHealth.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(rHealth.headers.get('referrer-policy'), 'no-referrer');
    assert.ok(rHealth.headers.get('cache-control')?.includes('no-store'));
    assert.equal(rHealth.headers.get('x-powered-by'), null);
    const health = (await rHealth.json()) as { status: string; service: string; version: string };
    assert.equal(health.status, 'ok');
    assert.equal(health.service, 'cleartext');
    assert.ok(health.version);
    console.log('PASS: GET /api/health returns 200 with security headers');

    // 2. GET /api/config
    const rConfig = await fetch(`${base}/api/config`);
    assert.equal(rConfig.status, 200);
    const config = (await rConfig.json()) as {
      processingLocation: string;
      entities: unknown[];
      supportedFormats: string[];
    };
    assert.equal(config.processingLocation, 'browser-only');
    assert.equal(config.entities.length, 6);
    assert.deepEqual(config.supportedFormats, ['txt', 'csv']);
    console.log('PASS: GET /api/config returns supported entities and settings');

    // 3. GET /api/policy
    const rPolicy = await fetch(`${base}/api/policy`);
    assert.equal(rPolicy.status, 200);
    const policy = (await rPolicy.json()) as {
      dataRetention: string;
      serverContentAcceptance: boolean;
      disclaimers: string[];
    };
    assert.equal(policy.dataRetention, 'none');
    assert.equal(policy.serverContentAcceptance, false);
    assert.ok(policy.disclaimers.length >= 2);
    console.log('PASS: GET /api/policy returns zero-retention policy and accuracy disclaimers');

    // 4. Reject POST /api/health (405)
    const rPost = await fetch(`${base}/api/health`, {
      method: 'POST',
      body: 'priya@example.com',
    });
    assert.equal(rPost.status, 405);
    assert.equal(rPost.headers.get('allow'), 'GET, HEAD, OPTIONS');
    console.log('PASS: Non-GET requests to /api/* are rejected with 405');

    // 5. Reject query params on /api/* (400)
    const rQuery = await fetch(`${base}/api/config?text=sensitive`);
    assert.equal(rQuery.status, 400);
    console.log('PASS: Unexpected query parameters on /api/* are rejected with 400');

    // 6. Unknown /api route returns 404
    const r404 = await fetch(`${base}/api/sanitize`);
    assert.equal(r404.status, 404);
    console.log('PASS: Unknown /api/* routes return 404');

    // 7. CORS rejects disallowed external origins (403)
    const rCorsBad = await fetch(`${base}/api/health`, {
      headers: { Origin: 'https://untrusted.example' },
    });
    assert.equal(rCorsBad.status, 403);
    console.log('PASS: CORS blocks untrusted origins with 403');

    // 8. CORS allows configured origins and OPTIONS preflight
    const rCorsOk = await fetch(`${base}/api/health`, {
      headers: { Origin: 'http://localhost:3000' },
    });
    assert.equal(rCorsOk.status, 200);
    assert.equal(rCorsOk.headers.get('access-control-allow-origin'), 'http://localhost:3000');

    const rPreflight = await fetch(`${base}/api/config`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:3000' },
    });
    assert.equal(rPreflight.status, 204);
    console.log('PASS: CORS allows configured origin and OPTIONS preflight');

    console.log('\nAll 8 backend endpoint & security tests passed.');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runBackendTests().catch((err) => {
  console.error('Backend test failed:', err);
  process.exit(1);
});
