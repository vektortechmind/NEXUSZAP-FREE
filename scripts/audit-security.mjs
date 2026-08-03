import { execFileSync } from "node:child_process";
import path from "node:path";

const rootDir = process.cwd();
const npmCli = process.env.npm_execpath;
const allowedAdvisory = { packageName: "react-router", source: 1124282 };
const projects = [
  { name: "root", cwd: rootDir },
  { name: "backend", cwd: path.join(rootDir, "backend") },
  { name: "frontend", cwd: path.join(rootDir, "frontend") },
];

function runAudit(project) {
  if (!npmCli) throw new Error("npm_execpath indisponivel; execute este script por npm run audit:security.");

  try {
    const stdout = execFileSync(process.execPath, [npmCli, "audit", "--json"], {
      cwd: project.cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    return JSON.parse(stdout);
  } catch (error) {
    const stdout = error?.stdout?.toString?.() ?? "";
    if (!stdout.trim()) throw error;
    return JSON.parse(stdout);
  }
}

function advisorySources(via) {
  return via
    .filter((entry) => entry && typeof entry === "object" && Number.isInteger(entry.source))
    .map((entry) => entry.source);
}

function isAllowedReactRouterException(name, details) {
  if (name === allowedAdvisory.packageName) {
    const sources = advisorySources(details.via ?? []);
    return sources.length === 1 && sources[0] === allowedAdvisory.source;
  }

  return name === "react-router-dom"
    && details.via?.length === 1
    && details.via[0] === allowedAdvisory.packageName;
}

function blockingVulnerabilities(report) {
  return Object.entries(report.vulnerabilities ?? {}).flatMap(([name, details]) => {
    if (!["high", "critical"].includes(details.severity)) return [];
    if (isAllowedReactRouterException(name, details)) return [];
    return [{ name, severity: details.severity }];
  });
}

let blocking = [];
for (const project of projects) {
  const report = runAudit(project);
  console.log(`${project.name}: ${JSON.stringify(report.metadata?.vulnerabilities ?? {})}`);

  const exceptions = Object.entries(report.vulnerabilities ?? {})
    .filter(([name, details]) => isAllowedReactRouterException(name, details))
    .map(([name]) => name);
  if (exceptions.length > 0) {
    console.log(`${project.name}: allowed documented advisory exception: ${exceptions.join(", ")}`);
  }

  blocking = blocking.concat(
    blockingVulnerabilities(report).map((item) => ({ project: project.name, ...item })),
  );
}

if (blocking.length > 0) {
  console.error("Blocking high/critical vulnerabilities detected:");
  for (const item of blocking) console.error(`- ${item.project}: ${item.name} (${item.severity})`);
  process.exitCode = 1;
} else {
  console.log("Security audit policy: PASS (no unapproved high/critical advisories).");
}
