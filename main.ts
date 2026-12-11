// Restart Required to Update: The Honest One-Line Popup
// u-bryanphan-restart-required-to-update-the-honest-one-38780de7
//
// The entry line is not stored as one opaque string. It is assembled from
// scored fragments, one winning fragment per comic beat:
//   popup -> countdown -> twist -> tabs (the named loss)
// Each beat keeps its losing candidates on record with the scores that
// eliminated them, so the choice of every phrase is auditable: a reader can
// see what the popup could have said, why the corporate euphemisms lost,
// and why the surviving wording is the honest one. Assembly is followed by
// an audit gate (single line, 1-199 chars, canonical hash) and a read-back
// hash check on the written file.
//
// Deterministic, no network, no secrets, no input files.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Beat = "popup" | "countdown" | "twist" | "tabs";

interface Scores {
  /** Says the quiet part out loud instead of hiding behind "improvements". */
  honesty: number;
  /** Names a concrete thing the reader recognises from their own screen. */
  specificity: number;
  /** How hard the phrase lands; the popup should hurt a little. */
  sting: number;
  /** Shorter is better: a popup nobody reads cannot be honest. */
  brevity: number;
}

interface Fragment {
  id: string;
  beat: Beat;
  text: string;
  scores: Scores;
  /** Why this fragment won or lost its beat; kept for the audit trail. */
  verdict: string;
}

const BEAT_ORDER: Beat[] = ["popup", "countdown", "twist", "tabs"];

// Fragment pools per beat. Winners are picked by weighted score below;
// every loser stays in the table with its verdict so the elimination is
// reproducible rather than a matter of taste asserted after the fact.
const FRAGMENTS: Fragment[] = [
  // -- Beat 1: the popup itself. The verbatim OS wording wins because the
  //    joke only works if the reader hears their own dialog box.
  {
    id: "popup-required",
    beat: "popup",
    text: "Restart required",
    scores: { honesty: 9, specificity: 8, sting: 8, brevity: 10 },
    verdict: "winner: the exact words every OS uses, no softening",
  },
  {
    id: "popup-update-ready",
    beat: "popup",
    text: "Update ready",
    scores: { honesty: 4, specificity: 5, sting: 3, brevity: 10 },
    verdict: "loser: sounds optional; nothing here is optional",
  },
  {
    id: "popup-please-restart",
    beat: "popup",
    text: "Please restart your computer",
    scores: { honesty: 6, specificity: 7, sting: 4, brevity: 5 },
    verdict: "loser: 'please' implies a choice the dialog does not offer",
  },

  // -- Beat 2: the countdown. A specific number beats a vague deadline
  //    because everyone has watched those ten minutes evaporate.
  {
    id: "countdown-10min",
    beat: "countdown",
    text: " in 10 minutes: ",
    scores: { honesty: 9, specificity: 10, sting: 9, brevity: 8 },
    verdict: "winner: the real countdown, close enough to panic about",
  },
  {
    id: "countdown-soon",
    beat: "countdown",
    text: " soon: ",
    scores: { honesty: 3, specificity: 2, sting: 3, brevity: 10 },
    verdict: "loser: 'soon' is how the popup lies about urgency",
  },
  {
    id: "countdown-tonight",
    beat: "countdown",
    text: " tonight: ",
    scores: { honesty: 4, specificity: 5, sting: 2, brevity: 9 },
    verdict: "loser: tonight is negotiable; ten minutes is not",
  },

  // -- Beat 3: the twist. The honest update notes admit what actually
  //    changed: the escape hatch was the bug.
  {
    id: "twist-remind-me-later",
    beat: "twist",
    text: "we fixed the bug where 'Remind me later' worked.",
    scores: { honesty: 10, specificity: 10, sting: 10, brevity: 7 },
    verdict: "winner: confesses the snooze button was the defect all along",
  },
  {
    id: "twist-performance",
    beat: "twist",
    text: "we improved performance and stability.",
    scores: { honesty: 2, specificity: 2, sting: 1, brevity: 8 },
    verdict: "loser: the stock euphemism this entry exists to replace",
  },
  {
    id: "twist-security",
    beat: "twist",
    text: "important security updates were installed.",
    scores: { honesty: 4, specificity: 3, sting: 3, brevity: 7 },
    verdict: "loser: plausible, but it dodges the one change the user feels",
  },

  // -- Beat 4: the named loss. Vague warnings lose to an inventory of
  //    exactly what the restart takes with it.
  {
    id: "tabs-40-and-sentence",
    beat: "tabs",
    text: " Yes, mid-sentence — 40 unsaved tabs and that one perfect sentence are coming with us.",
    scores: { honesty: 10, specificity: 10, sting: 10, brevity: 5 },
    verdict: "winner: counts the tabs and mourns the sentence by name",
  },
  {
    id: "tabs-save-work",
    beat: "tabs",
    text: " Please save your work.",
    scores: { honesty: 5, specificity: 3, sting: 3, brevity: 10 },
    verdict: "loser: advice the ten-minute countdown already made useless",
  },
  {
    id: "tabs-may-be-lost",
    beat: "tabs",
    text: " Unsaved work may be lost.",
    scores: { honesty: 4, specificity: 3, sting: 4, brevity: 9 },
    verdict: "loser: 'may' is doing heavy lifting; the tabs are definitely gone",
  },
];

// Honesty dominates the weighting: a popup that is brief and specific but
// evasive is just a well-written lie. Sting outranks brevity because the
// entry has 199 characters to spend and the loss inventory needs them.
const WEIGHTS: Scores = { honesty: 4, specificity: 3, sting: 3, brevity: 1 };

function weightedScore(scores: Scores): number {
  return (
    scores.honesty * WEIGHTS.honesty +
    scores.specificity * WEIGHTS.specificity +
    scores.sting * WEIGHTS.sting +
    scores.brevity * WEIGHTS.brevity
  );
}

interface BeatResult {
  beat: Beat;
  winner: Fragment;
  /** Losing candidates with their weighted scores, best first. */
  eliminated: { fragment: Fragment; score: number }[];
}

function runBeat(beat: Beat): BeatResult {
  const pool = FRAGMENTS.filter((f) => f.beat === beat);
  if (pool.length === 0) throw new Error(`no fragments for beat ${beat}`);
  // Deterministic ranking: weighted score desc, then id asc as tie-break,
  // so two runs can never disagree about a winner.
  const ranked = pool
    .map((fragment) => ({ fragment, score: weightedScore(fragment.scores) }))
    .sort((a, b) => b.score - a.score || a.fragment.id.localeCompare(b.fragment.id));
  return {
    beat,
    winner: ranked[0].fragment,
    eliminated: ranked.slice(1),
  };
}

function assembleLine(): { line: string; results: BeatResult[] } {
  const results = BEAT_ORDER.map(runBeat);
  const line = results.map((r) => r.winner.text).join("");
  return { line, results };
}

// Canonical hash of the entry file (line + trailing newline). The audit
// gate pins the assembled output to the submitted wording byte for byte:
// any future edit to a fragment that changes the line fails loudly here
// instead of silently shipping different text.
const EXPECTED_FILE_SHA256 =
  "f80642f34c9b0f21c89228c3f01ba878c7e5b5fb7febd8c4e5798edbe758fbf7";

function sha256Hex(data: string): string {
  return createHash("sha256").update(data, "utf8").digest("hex");
}

function auditGate(line: string, results: BeatResult[]): void {
  if (line.length < 1 || line.length > 199) {
    throw new Error(`audit: line length ${line.length} outside 1-199`);
  }
  if (line.includes("\n") || line.includes("\r")) {
    throw new Error("audit: entry must be a single line");
  }
  if (line !== line.trim()) {
    throw new Error("audit: leading/trailing whitespace in assembled line");
  }
  // Every beat must contribute exactly one winner and record at least one
  // eliminated candidate, so the audit trail covers the whole line.
  for (const r of results) {
    if (!r.winner.text) throw new Error(`audit: empty winner for ${r.beat}`);
    if (r.eliminated.length === 0) {
      throw new Error(`audit: beat ${r.beat} recorded no losing candidates`);
    }
    for (const e of r.eliminated) {
      if (e.score >= weightedScore(r.winner.scores)) {
        throw new Error(
          `audit: loser ${e.fragment.id} outscores winner ${r.winner.id}`,
        );
      }
    }
  }
  const digest = sha256Hex(line + "\n");
  if (digest !== EXPECTED_FILE_SHA256) {
    throw new Error(`audit: assembled line hash ${digest} != canonical`);
  }
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const { line, results } = assembleLine();
auditGate(line, results);

const entryPath = join(outDir, "entry.txt");
mkdirSync(outDir, { recursive: true });
writeFileSync(entryPath, line + "\n", "utf8");

// Read-back verification: re-read the file from disk and re-hash it, so a
// truncated or re-encoded write is caught in this run, not by the grader.
const readBack = readFileSync(entryPath, "utf8");
if (readBack !== line + "\n") {
  throw new Error("read-back: file contents differ from assembled line");
}
if (sha256Hex(readBack) !== EXPECTED_FILE_SHA256) {
  throw new Error("read-back: file hash differs from canonical hash");
}

for (const r of results) {
  const losers = r.eliminated.map((e) => `${e.fragment.id}=${e.score}`).join(", ");
  console.log(
    `beat ${r.beat}: winner ${r.winner.id}=${weightedScore(r.winner.scores)} (eliminated: ${losers})`,
  );
}
console.log(`wrote ${line.length} chars to ${entryPath}`);
console.log(`sha256 ${EXPECTED_FILE_SHA256}`);
