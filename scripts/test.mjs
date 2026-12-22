/**
 * Runs every lib/*.test.ts and fails if any does. A script rather than a
 * shell loop so `npm test` works on Windows too.
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

const files = readdirSync("lib").filter((f) => f.endsWith(".test.ts"));
const failed = files.filter((f) => {
  console.log(`\n# lib/${f}`);
  return spawnSync(process.execPath, [`lib/${f}`], { stdio: "inherit" }).status !== 0;
});

console.log(failed.length ? `\nFAILED: ${failed.join(", ")}` : `\nAll ${files.length} test files passed.`);
process.exit(failed.length ? 1 : 0);
