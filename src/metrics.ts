import "dotenv/config";
import { readFileSync } from "node:fs";

// Compares the AI's scores with the professor's and prints the numbers.
//   npm run metrics -- runs/baseline-run1.json runs/baseline-run2.json runs/baseline-run3.json
//   add --errors to also list every answer the AI got wrong
//
// Cost: set PRICE_INPUT_PER_M and PRICE_OUTPUT_PER_M in .env (US$ per 1 million tokens,
// from Google's pricing page). Without them we still show tokens, just not dollars.

type Row = {
  id: string;
  questionId: string;
  professorScore: number;
  aiScore: number | null;
  ms: number;
  modelCalls: number;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  error: string | null;
};
type Run = { name: string; model: string; commit: string; rows: Row[] };

const args = process.argv.slice(2);
const showErrors = args.includes("--errors");
const setIndex = args.indexOf("--set");
const set = setIndex >= 0 ? args[setIndex + 1] : "all"; // "tune", "test" or "all"
const files = args.filter((a, i) => !a.startsWith("--") && (setIndex < 0 || i !== setIndex + 1));
if (files.length === 0 || !["tune", "test", "all"].includes(set)) {
  console.log("Usage: npm run metrics -- runs/<file>.json [more files] [--set tune|test] [--errors]");
  process.exit(1);
}

// Keep only the answers in the chosen half.
const keep: Set<string> | null =
  set === "all" ? null : new Set(JSON.parse(readFileSync("splits/split.json", "utf8"))[set]);
const runs: Run[] = files.map((f) => {
  const run: Run = JSON.parse(readFileSync(f, "utf8"));
  return { ...run, rows: run.rows.filter((r) => !keep || keep.has(r.id)) };
});

// ---------- the agreement numbers for one run ----------

// Quadratic weighted kappa: 1 = perfect agreement, 0 = no better than chance.
// A miss by 2 points counts 4x as bad as a miss by 1 (that's the "quadratic").
function quadraticKappa(prof: number[], ai: number[], k = 5): number {
  const n = prof.length;
  const observed = Array.from({ length: k }, () => Array(k).fill(0));
  prof.forEach((p, i) => observed[p][ai[i]]++);
  const profCount = Array(k).fill(0);
  const aiCount = Array(k).fill(0);
  prof.forEach((p) => profCount[p]++);
  ai.forEach((a) => aiCount[a]++);

  let num = 0;
  let den = 0;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      const weight = (i - j) ** 2 / (k - 1) ** 2;
      const expected = (profCount[i] * aiCount[j]) / n; // what chance alone would give
      num += weight * observed[i][j];
      den += weight * expected;
    }
  }
  return den === 0 ? 1 : 1 - num / den;
}

function agreement(rows: Row[]) {
  const scored = rows.filter((r) => r.aiScore !== null);
  const diffs = scored.map((r) => r.aiScore! - r.professorScore);
  const n = scored.length;
  return {
    n,
    missing: rows.length - n, // AI gave no readable score
    exact: diffs.filter((d) => d === 0).length / n,
    within1: diffs.filter((d) => Math.abs(d) <= 1).length / n,
    bigMiss: diffs.filter((d) => Math.abs(d) >= 2).length / n,
    bias: diffs.reduce((s, d) => s + d, 0) / n, // + = too generous, - = too harsh
    mae: diffs.reduce((s, d) => s + Math.abs(d), 0) / n, // average size of a miss
    kappa: quadraticKappa(
      scored.map((r) => r.professorScore),
      scored.map((r) => r.aiScore!),
    ),
  };
}

// ---------- small helpers for printing ----------

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const range = (xs: number[], f: (x: number) => string) =>
  xs.length > 1 ? `${f(mean(xs))}  (runs: ${xs.map(f).join(", ")})` : f(xs[0]);
const percentile = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

// ---------- 1. agreement, per run and averaged ----------

console.log(`\nModel: ${runs[0].model}   Code version: ${runs.map((r) => r.commit).join(", ")}`);
console.log(`Runs: ${runs.map((r) => r.name).join(", ")}\n`);

const perRun = runs.map((r) => agreement(r.rows));
const col = (key: keyof ReturnType<typeof agreement>) => perRun.map((m) => m[key]);

console.log(`AGREEMENT WITH THE PROFESSOR (${set === "all" ? "all" : set + " set:"} ${runs[0].rows.length} answers)`);
console.log(`  Exact match        ${range(col("exact"), pct)}`);
console.log(`  Within ±1          ${range(col("within1"), pct)}`);
console.log(`  Off by 2 or more   ${range(col("bigMiss"), pct)}`);
console.log(`  Bias (AI - prof)   ${range(col("bias"), (x) => (x >= 0 ? "+" : "") + x.toFixed(2))}`);
console.log(`  Avg miss (MAE)     ${range(col("mae"), (x) => x.toFixed(2))}`);
console.log(`  Weighted kappa     ${range(col("kappa"), (x) => x.toFixed(2))}`);
const missing = col("missing").reduce((s, x) => s + x, 0);
if (missing > 0) console.log(`  No score read      ${missing} answer(s) across all runs`);

// ---------- 2. per question ----------

console.log("\nPER QUESTION (averaged over runs)");
for (const q of [...new Set(runs[0].rows.map((r) => r.questionId))]) {
  const m = runs.map((r) => agreement(r.rows.filter((x) => x.questionId === q)));
  console.log(
    `  ${q}  exact ${pct(mean(m.map((x) => x.exact)))}   within±1 ${pct(mean(m.map((x) => x.within1)))}` +
      `   2+ off ${pct(mean(m.map((x) => x.bigMiss)))}   bias ${mean(m.map((x) => x.bias)).toFixed(2)}`,
  );
}

// ---------- 3. confusion table (all runs together) ----------

console.log("\nCONFUSION TABLE (rows = professor, columns = AI, all runs together)");
console.log("            AI:  0    1    2    3    4    none");
for (let p = 0; p <= 4; p++) {
  const counts = [0, 1, 2, 3, 4].map(
    (a) => runs.flatMap((r) => r.rows).filter((x) => x.professorScore === p && x.aiScore === a).length,
  );
  const none = runs.flatMap((r) => r.rows).filter((x) => x.professorScore === p && x.aiScore === null).length;
  console.log(`  prof ${p}       ${counts.map((c) => String(c).padStart(3)).join("  ")}  ${String(none).padStart(4)}`);
}

// ---------- 4. consistency: same answer, same score every run? ----------

if (runs.length > 1) {
  const ids = runs[0].rows.map((r) => r.id);
  const flips = ids.filter((id) => new Set(runs.map((r) => r.rows.find((x) => x.id === id)?.aiScore)).size > 1);
  console.log(`\nCONSISTENCY ACROSS ${runs.length} RUNS`);
  console.log(`  Same score every run: ${pct(1 - flips.length / ids.length)}  (${flips.length} answers changed: ${flips.join(", ") || "none"})`);
}

// ---------- 5. cost and speed ----------

const all = runs.flatMap((r) => r.rows).filter((r) => !r.error);
const inTok = mean(all.map((r) => r.inputTokens));
const outTok = mean(all.map((r) => r.outputTokens));
const thinkTok = mean(all.map((r) => r.reasoningTokens));
const priceIn = Number(process.env.PRICE_INPUT_PER_M);
const priceOut = Number(process.env.PRICE_OUTPUT_PER_M);

console.log("\nCOST AND SPEED (per graded answer)");
console.log(`  Model calls        ${mean(all.map((r) => r.modelCalls)).toFixed(2)}`);
console.log(`  Tokens in / out    ${inTok.toFixed(0)} / ${outTok.toFixed(0)}  (of which hidden thinking: ${thinkTok.toFixed(0)})`);
if (priceIn > 0 && priceOut > 0) {
  const cost = (inTok * priceIn + outTok * priceOut) / 1_000_000;
  console.log(`  Cost               $${cost.toFixed(6)} per grade  ->  $${(cost * 1000).toFixed(3)} per 1,000 grades`);
  console.log(`                     (prices used: $${priceIn} in / $${priceOut} out per 1M tokens)`);
} else {
  console.log("  Cost               set PRICE_INPUT_PER_M and PRICE_OUTPUT_PER_M in .env to see dollars");
}
const times = all.map((r) => r.ms);
console.log(`  Time               median ${(percentile(times, 50) / 1000).toFixed(2)}s   p95 ${(percentile(times, 95) / 1000).toFixed(2)}s   (includes any rate-limit waits)`);

// ---------- 6. optional: list the mistakes ----------

if (showErrors) {
  const answers = new Map(
    readFileSync("data/answers.jsonl", "utf8")
      .split("\n")
      .filter((l) => l.trim())
      .map((l) => JSON.parse(l))
      .map((a) => [a.id, a.answer as string]),
  );
  console.log("\nANSWERS THE AI GOT WRONG (in at least one run), biggest misses first");
  const ids = runs[0].rows.map((r) => r.id);
  const wrong = ids
    .map((id) => {
      const scores = runs.map((r) => r.rows.find((x) => x.id === id)!.aiScore);
      const prof = runs[0].rows.find((x) => x.id === id)!;
      const worst = Math.max(...scores.map((s) => (s === null ? 9 : Math.abs(s - prof.professorScore))));
      return { id, q: prof.questionId, prof: prof.professorScore, scores, worst };
    })
    .filter((w) => w.worst > 0)
    .sort((a, b) => b.worst - a.worst);
  for (const w of wrong) {
    const text = answers.get(w.id)!.replace(/\s+/g, " ");
    console.log(`\n  ${w.id} (${w.q})  professor ${w.prof}  AI ${w.scores.map((s) => s ?? "-").join("/")}`);
    console.log(`    "${text.length > 160 ? text.slice(0, 160) + "..." : text}"`);
  }
}
console.log();