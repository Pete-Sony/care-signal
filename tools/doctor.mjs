import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const checks = [];

function check(name, passed, detail) {
  checks.push({ name, passed, detail });
}

function version(command, args = ["--version"]) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.status !== 0) return null;
  return result.stdout.trim() || "available";
}

const nodeMajor = Number(process.versions.node.split(".")[0]);
check("Node >= 22", nodeMajor >= 22, process.version);
const npmVersion = version("npm");
const gitVersion = version("git");
const vercelVersion = version("npx", ["vercel", "--version"]);
const playwrightVersion = version("npx", ["playwright", "--version"]);
check("npm", Boolean(npmVersion), npmVersion ?? "not found");
check("git", Boolean(gitVersion), gitVersion ?? "not found");
check(
  "Vercel CLI",
  Boolean(vercelVersion),
  vercelVersion ?? "not found",
);
check(
  "Playwright",
  Boolean(playwrightVersion),
  playwrightVersion ?? "not found",
);
check(
  "Vercel project link",
  existsSync(".vercel/project.json"),
  existsSync(".vercel/project.json") ? "linked" : "run npx vercel link",
);

const localEnv = existsSync(".env.local")
  ? readFileSync(".env.local", "utf8")
  : "";
const hasLocalModel = /^GEMINI_MODEL=/m.test(localEnv);
const hasLocalAuth =
  /^VERCEL_OIDC_TOKEN=/m.test(localEnv) ||
  /^AI_GATEWAY_API_KEY=/m.test(localEnv);

check(
  "Local model configuration",
  hasLocalModel,
  hasLocalModel ? "GEMINI_MODEL present" : "pull Vercel development env",
);
check(
  "Local AI authentication",
  hasLocalAuth,
  hasLocalAuth
    ? "short-lived OIDC or AI Gateway key present"
    : "fallback mode remains available",
);

for (const item of checks) {
  console.log(`${item.passed ? "PASS" : "FAIL"}  ${item.name}: ${item.detail}`);
}

const requiredFailures = checks.filter(
  (item) =>
    !item.passed &&
    !["Local AI authentication"].includes(item.name),
);
if (requiredFailures.length > 0) process.exitCode = 1;
