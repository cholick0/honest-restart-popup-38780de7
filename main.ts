// Restart Required to Update: The Honest One-Line Popup
// u-bryanphan-restart-required-to-update-the-honest-one-38780de7
// Writes one brutally honest restart popup line to <output>/entry.txt.
// Deterministic, no network, no secrets, no input files.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LINE =
  "Restart required to install updates: we fixed the bug where 'Remind me later' worked. Your 40 unsaved tabs send their regards.";

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.txt"), LINE + "\n", "utf8");
console.log(`wrote ${LINE.length} chars to ${join(outDir, "entry.txt")}`);
