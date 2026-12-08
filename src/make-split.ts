import { mkdirSync, writeFileSync } from "node:fs";
import { loadAnswers } from "./data";

// Splits the 60 answers into two halves, once, before we change the grader:
//   tune: we may look at these and change the grader to fix them
//   test: we only score on these at the end, to see if the fixes really work
// Each half gets 10 answers per question and a similar mix of scores.
// The shuffle uses a fixed seed, so anyone running this gets the same split.
//   npm run split

const SEED = 42;

// Small random number generator that always gives the same numbers for the same seed.
function seededRandom(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const random = seededRandom(SEED);
const answers = loadAnswers();
const tune: string[] = [];
const test: string[] = [];

for (const [i, q] of [...new Set(answers.map((a) => a.questionId))].entries()) {
  // Shuffle this question's answers, then sort by score (the shuffle breaks ties),
  // then deal them out alternately, like dealing cards to two players.
  const list = answers
    .filter((a) => a.questionId === q)
    .map((a) => ({ a, r: random() }))
    .sort((x, y) => x.a.professorScore - y.a.professorScore || x.r - y.r)
    .map((x) => x.a);
  list.forEach((a, j) => ((j + i) % 2 === 0 ? tune : test).push(a.id));
}

mkdirSync("splits", { recursive: true });
writeFileSync("splits/split.json", JSON.stringify({ seed: SEED, tune: tune.sort(), test: test.sort() }, null, 2));

// Print a summary so we can check both halves look alike.
for (const [name, ids] of [["tune", tune], ["test", test]] as const) {
  const rows = answers.filter((a) => ids.includes(a.id));
  const byScore = [0, 1, 2, 3, 4].map((s) => rows.filter((a) => a.professorScore === s).length);
  const avg = rows.reduce((s, a) => s + a.professorScore, 0) / rows.length;
  console.log(`${name}: ${rows.length} answers   scores 0-4: ${byScore.join(" / ")}   average ${avg.toFixed(2)}`);
}
console.log("Saved to splits/split.json");