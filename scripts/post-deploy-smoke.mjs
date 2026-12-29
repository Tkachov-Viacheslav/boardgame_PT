const webUrl = (process.env.SMOKE_WEB_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');
const serverUrl = (process.env.SMOKE_SERVER_URL ?? 'http://127.0.0.1:8080').replace(/\/$/, '');

const checks = [
  { name: 'Web home', url: `${webUrl}/`, expectStatus: 200 },
  { name: 'Web llms.txt', url: `${webUrl}/llms.txt`, expectStatus: 200 },
  { name: 'Web AI site-data', url: `${webUrl}/api/ai/site-data`, expectStatus: 200 },
  { name: 'Server health', url: `${serverUrl}/health`, expectStatus: 200 },
  { name: 'Server public rooms', url: `${serverUrl}/rooms/public`, expectStatus: 200 },
];

async function run() {
  let failed = 0;

  for (const check of checks) {
    const start = Date.now();
    try {
      const response = await fetch(check.url, { signal: AbortSignal.timeout(10_000) });
      const ms = Date.now() - start;
      if (response.status !== check.expectStatus) {
        console.error(`[FAIL] ${check.name}: expected ${check.expectStatus}, got ${response.status} (${ms}ms)`);
        failed += 1;
      } else {
        console.log(`[PASS] ${check.name}: ${response.status} (${ms}ms)`);
      }
    } catch (error) {
      console.error(`[FAIL] ${check.name}: ${error instanceof Error ? error.message : String(error)}`);
      failed += 1;
    }
  }

  if (failed > 0) {
    process.exitCode = 1;
  }
}

run();
