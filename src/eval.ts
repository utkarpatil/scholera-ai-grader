import { mkdirSync, writeFileSync } from "node:fs";
import { loadAnswers, loadQuestions } from "./data";
import { gradeAnswer } from "./grader";

// Grades every answer once and saves the results.
// Measuring how good the grader is, is up to you.
const questions = loadQuestions();
const answers = loadAnswers();

const results = [];
for (const a of answers) {
  const question = questions.find((q) => q.id === a.questionId)!;
  const result = await gradeAnswer(question, a.answer);
  results.push({ id: a.id, professorScore: a.professorScore, aiScore: result.score, raw: result.raw });
  process.stdout.write(".");
}

mkdirSync("results", { recursive: true });
writeFileSync("results/latest.json", JSON.stringify(results, null, 2));
console.log(`\nGraded ${results.length} answers. Saved to results/latest.json`);
