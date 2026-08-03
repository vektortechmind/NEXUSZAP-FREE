const { spawn } = require("node:child_process");

const DEFAULT_STEP_TIMEOUT_MS = 120_000;
const configuredTimeout = Number(process.env.BACKEND_TEST_STEP_TIMEOUT_MS);
const stepTimeoutMs = Number.isFinite(configuredTimeout) && configuredTimeout > 0 ? configuredTimeout : DEFAULT_STEP_TIMEOUT_MS;

const testScripts = [
  "integration-dashboard-api.cjs", "integration-credentials-api.cjs", "integration-dispatch-runtime-api.cjs",
  "integration-dispatch-receipt-api.cjs", "integration-dispatch-retry-api.cjs", "integration-dispatch-template-api.cjs",
  "integration-event-normalization-api.cjs", "integration-events-api.cjs", "integration-auth-api.cjs",
  "webhook-endpoint-foundation-api.cjs", "webhook-ingestion-api.cjs", "env-validation-api.cjs",
  "message-event-type-contract.cjs", "security-api.cjs", "secrets-api.cjs", "file-security.cjs",
  "prompt-injection.cjs", "update-disabled.cjs",
  "update-prisma-status-classification.cjs", "setup-api.cjs", "ops-postgresql-cleanup.cjs", "smoke-api.cjs",
  "instance-cards-api.cjs", "instance-limit-api.cjs", "provider-fallback-api.cjs", "knowledge-isolation-api.cjs",
  "memory-runtime-api.cjs", "local-file-storage-api.cjs", "interactive-cta-url-helper-api.cjs", "chat-api.cjs",
  "chat-content-media-api.cjs", "chat-websocket-api.cjs", "scheduled-dispatch-api.cjs", "scheduled-dispatch-worker-api.cjs",
];

function runScript(scriptName) {
  return new Promise((resolve, reject) => {
    const startedAt = performance.now();
    const child = spawn(process.execPath, [`scripts/${scriptName}`], { stdio: "inherit" });
    const timer = setTimeout(() => {
      const elapsedSeconds = ((performance.now() - startedAt) / 1_000).toFixed(1);
      child.kill("SIGTERM");
      reject(new Error(`[backend:test] TIMEOUT ${scriptName} after ${elapsedSeconds}s (limit ${stepTimeoutMs / 1_000}s; pending resource: child process)`));
    }, stepTimeoutMs);

    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("exit", (code, signal) => {
      clearTimeout(timer);
      const elapsedSeconds = ((performance.now() - startedAt) / 1_000).toFixed(1);
      if (code === 0) return resolve(elapsedSeconds);
      reject(new Error(`[backend:test] FAILED ${scriptName} after ${elapsedSeconds}s (code ${code}, signal ${signal ?? "none"})`));
    });
  });
}

async function main() {
  const suiteStartedAt = performance.now();
  console.log(`[backend:test] ${testScripts.length} steps; per-step timeout ${stepTimeoutMs / 1_000}s`);
  for (const [index, scriptName] of testScripts.entries()) {
    console.log(`[backend:test] START ${index + 1}/${testScripts.length} ${scriptName}`);
    const elapsedSeconds = await runScript(scriptName);
    console.log(`[backend:test] PASS  ${index + 1}/${testScripts.length} ${scriptName} (${elapsedSeconds}s)`);
  }
  console.log(`[backend:test] COMPLETE in ${((performance.now() - suiteStartedAt) / 1_000).toFixed(1)}s`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
