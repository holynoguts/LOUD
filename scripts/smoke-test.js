const base = process.env.SMOKE_BASE_URL || 'http://localhost:3000';
const endpoints = [
  '/api/health',
  '/api/events',
  '/api/artists',
  '/api/venues',
  '/api/auth/me'
];
let failed = false;
for (const endpoint of endpoints) {
  try {
    const response = await fetch(new URL(endpoint, base), { signal: AbortSignal.timeout(8000) });
    const body = await response.json();
    const valid = response.ok && (endpoint === '/api/health' ? body.status === 'ok' : true);
    console.log(`${valid ? 'OK' : 'FAIL'} ${endpoint}: HTTP ${response.status}`);
    if (!valid) {
      failed = true;
    }
  } catch (error) {
    failed = true;
    console.error(`FAIL ${endpoint}: ${error.message}`);
  }
}
if (failed) {
  process.exitCode = 1;
}
