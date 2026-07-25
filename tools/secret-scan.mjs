import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const ignored = new Set([".git", ".next", "coverage", "node_modules"]);
const textExtensions = new Set([
  ".css",
  ".env",
  ".example",
  ".js",
  ".json",
  ".md",
  ".mjs",
  ".ts",
  ".tsx",
  ".yml",
  ".yaml",
]);
const patterns = [
  { name: "Google API key", pattern: /AIza[0-9A-Za-z_-]{30,}/g },
  {
    name: "private key",
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  },
  {
    name: "hard-coded Gemini secret",
    pattern: /GEMINI_API_KEY\s*=\s*["'][^"']+["']/g,
  },
];

async function filesUnder(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (ignored.has(entry.name)) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await filesUnder(absolute)));
    else if (
      textExtensions.has(path.extname(entry.name)) ||
      entry.name.startsWith(".env")
    ) {
      files.push(absolute);
    }
  }
  return files;
}

const findings = [];
for (const file of await filesUnder(root)) {
  const content = await readFile(file, "utf8");
  for (const { name, pattern } of patterns) {
    pattern.lastIndex = 0;
    if (pattern.test(content)) {
      findings.push(`${path.relative(root, file)}: ${name}`);
    }
  }
}

if (findings.length > 0) {
  console.error(`Secret scan failed:\n${findings.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log("Secret scan passed.");
}
