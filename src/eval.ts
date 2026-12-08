import { mkdirSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { loadAnswers, loadQuestions } from "./data";
import { gradeAnswer } from "./grader";
import { usageLog } from "./usage";

// Grades every answer once and saves the results to runs/<name>.json.
//   npm run eval -- baseline-run1
// Each run gets its own file, so runs can be compared later.
const runName = process.argv[2] ?? `run-${new Date().toISOString().replace(/[:.]/g, "-")}`;

const questions = loadQuestions();
const answers = loadAnswers();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// The free tier allows only a few calls per minute. If Google says
// "too many requests" (429), wait and try again instead of crashing.
async function gradeWithRetry(question: Parameters<typeof gradeAnswer>[0], answer: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return { result: await gradeAnswer(question, answer), error: null };
    } catch (err) {
      const msg = String((err as Error).message ?? err);
            // 429 = too many requests, 503 = Google's servers are busy. Both are temporary: wait and retry.
      const temporary = /429|quota|rate|RESOURCE_EXHAUSTED|503|UNAVAILABLE|overloaded|high demand/i.test(msg);
      if (!temporary || attempt >= 6) return { result: null, error: msg.slice(0, 300) };
      process.stdout.write("w"); // waiting
      await sleep(15_000 * attempt);
    }
  }
}

const rows = [];
for (const a of answers) {
  const question = questions.find((q) => q.id === a.questionId)!;

  const callsBefore = usageLog.length;
  const start = performance.now();
  const { result, error } = await gradeWithRetry(question, a.answer);
  const ms = Math.round(performance.now() - start);
  const calls = usageLog.slice(callsBefore); // every model call made for this answer

  rows.push({
    id: a.id,
    questionId: a.questionId,
    professorScore: a.professorScore,
    aiScore: result?.score ?? null,
    ms, // total time for this answer, including any waiting
    modelCalls: calls.length,
    inputTokens: calls.reduce((s, c) => s + c.inputTokens, 0),
    outputTokens: calls.reduce((s, c) => s + c.outputTokens, 0),
    reasoningTokens: calls.reduce((s, c) => s + c.reasoningTokens, 0),
    raw: result?.raw ?? null,
    error,
  });
  process.stdout.write(error ? "x" : ".");
}

let commit = "unknown";
try {
  commit = execSync("git rev-parse --short HEAD").toString().trim();
} catch {}

const run = {
  name: runName,
  model: process.env.MODEL,
  commit, // which version of the code made these results
  date: new Date().toISOString(),
  rows,
};

mkdirSync("runs", { recursive: true });
writeFileSync(`runs/${runName}.json`, JSON.stringify(run, null, 2));
const failed = rows.filter((r) => r.error).length;
console.log(`\nGraded ${rows.length} answers (${failed} failed). Saved to runs/${runName}.json`);