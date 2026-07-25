const baseUrl = process.env.CARE_SIGNAL_URL ?? process.argv[2];
const total = Number(process.env.LOAD_REQUESTS ?? "100");
const concurrency = Number(process.env.LOAD_CONCURRENCY ?? "20");

if (!baseUrl) {
  console.error(
    "Usage: npm run load:smoke -- https://your-care-signal.example",
  );
  process.exit(1);
}

if (
  !Number.isInteger(total) ||
  !Number.isInteger(concurrency) ||
  total < 1 ||
  total > 1_000 ||
  concurrency < 1 ||
  concurrency > 100
) {
  throw new Error("LOAD_REQUESTS or LOAD_CONCURRENCY is outside the safe range.");
}

const queue = Array.from({ length: total }, (_, index) => index);
const latencies = [];
let failures = 0;

async function worker() {
  while (queue.length > 0) {
    queue.pop();
    const startedAt = performance.now();
    try {
      const response = await fetch(baseUrl, {
        headers: { "User-Agent": "CareSignal-load-smoke/1.0" },
      });
      if (!response.ok || !(await response.text()).includes("CareSignal")) {
        failures += 1;
      }
    } catch {
      failures += 1;
    } finally {
      latencies.push(performance.now() - startedAt);
    }
  }
}

const suiteStartedAt = performance.now();
await Promise.all(Array.from({ length: concurrency }, () => worker()));
latencies.sort((a, b) => a - b);
const p95 = latencies[Math.max(0, Math.ceil(latencies.length * 0.95) - 1)];
const elapsedMs = performance.now() - suiteStartedAt;

if (failures > 0) {
  throw new Error(`${failures} of ${total} hosted requests failed.`);
}

console.log(
  JSON.stringify(
    {
      requests: total,
      concurrency,
      failures,
      p95Ms: Math.round(p95),
      elapsedMs: Math.round(elapsedMs),
      status: "pass",
    },
    null,
    2,
  ),
);
