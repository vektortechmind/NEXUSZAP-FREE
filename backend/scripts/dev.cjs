// Runner de desenvolvimento sem dependencias extras.
//
// Motivo: o Baileys 7 e ESM-only e o interop CJS do tsx (require de ESM) falha com
// ERR_PACKAGE_PATH_NOT_EXPORTED em "whatsapp-rust-bridge". Compilar com tsc (CommonJS,
// igual a producao) e rodar com "node --watch" mantem o require(esm) nativo do Node,
// que resolve o Baileys corretamente.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.join(__dirname, "..");
const entryPath = path.join(projectRoot, "dist", "server.js");
const tscBin = require.resolve("typescript/bin/tsc");
const STARTUP_TIMEOUT_MS = 120_000;

let runtime = null;
let stopping = false;

const compiler = spawn(process.execPath, [tscBin, "--watch", "--preserveWatchOutput"], {
  cwd: projectRoot,
  stdio: "inherit",
});

function stop(code) {
  if (stopping) return;
  stopping = true;
  runtime?.kill("SIGTERM");
  compiler.kill("SIGTERM");
  setTimeout(() => process.exit(code), 1_000).unref();
}

process.on("SIGINT", () => stop(130));
process.on("SIGTERM", () => stop(143));

compiler.on("exit", (code, signal) => {
  if (stopping) return;
  console.error(`[dev] tsc encerrou (code=${code ?? "null"}, signal=${signal ?? "none"})`);
  stop(code ?? 1);
});

function startRuntime() {
  // O ambiente do host pode trazer PORT (ex.: PORT=0 herdado do runner da IDE) e o
  // dotenv nao sobrescreve variavel ja definida, o que faria o Fastify ouvir numa
  // porta efemera. No dev a fonte de verdade e backend/.env, entao removemos PORT.
  const env = { ...process.env };
  delete env.PORT;

  runtime = spawn(process.execPath, ["--watch", entryPath], {
    cwd: projectRoot,
    stdio: "inherit",
    env,
  });
}

const startedAt = Date.now();
const poll = setInterval(() => {
  if (fs.existsSync(entryPath)) {
    clearInterval(poll);
    startRuntime();
    return;
  }
  if (Date.now() - startedAt > STARTUP_TIMEOUT_MS) {
    clearInterval(poll);
    console.error(`[dev] dist/server.js nao foi gerado em ${STARTUP_TIMEOUT_MS / 1_000}s`);
    stop(1);
  }
}, 250);
