// Copies only the public site files into _site/, which Cloudflare deploys.
// Anything not listed here (README, tests, scripts, .github, node_modules) is not published.
import { cpSync, rmSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "_site");

export const PUBLIC = ["index.html", "_headers", "assets", "privacy", "spots", "support", "robots.txt", "sitemap.xml"];

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const entry of PUBLIC) {
  cpSync(join(root, entry), join(out, entry), { recursive: true });
}
console.log(`Built ${PUBLIC.length} entries into _site/`);
