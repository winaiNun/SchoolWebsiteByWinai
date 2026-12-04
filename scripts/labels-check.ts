// Verifies the label registry and the code agree:
//  - every label key used in src/ exists in LABELS
//  - every key in LABELS is used somewhere (otherwise it is dead)
// Run: npm run labels:check
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { LABEL_KEYS, isLabelKey } from "../src/core/site/labels";

function walk(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === "generated" || name === "node_modules") continue;
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(name) && !p.endsWith(join("core", "site", "labels.ts"))) out.push(p);
  }
  return out;
}

const used = new Map<string, string[]>();
const re = /\blabel(?:Icon|Color)?\(\s*[\w.]+\s*,\s*"([^"]+)"\s*[,)]|\blabelKey(?:=|:\s*)"([^"]+)"/g; // labelKey: "…" = registry-driven lists (e.g. SYSTEM_PAGES in menu.ts)
for (const file of walk("src")) {
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(re)) {
    const key = m[1] ?? m[2];
    used.set(key, [...(used.get(key) ?? []), file]);
  }
}

let failed = false;
for (const [key, files] of used) {
  if (!isLabelKey(key)) {
    failed = true;
    console.error(`✗ unknown label key "${key}" in ${files.join(", ")}`);
  }
}
const unused = LABEL_KEYS.filter((k) => !used.has(k));
for (const k of unused) {
  failed = true;
  console.error(`✗ label "${k}" is in the registry but never used`);
}
console.log(`${used.size} keys used, ${LABEL_KEYS.length} in registry`);
if (failed) process.exit(1);
console.log("✓ labels OK");
