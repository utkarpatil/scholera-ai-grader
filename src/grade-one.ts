import { loadQuestions } from "./data";
import { gradeAnswer } from "./grader";

// Grade a single answer from the command line:
//   npm run grade -- q1 "your answer here"
const [questionId, ...words] = process.argv.slice(2);
const question = loadQuestions().find((q) => q.id === questionId);
if (!question || words.length === 0) {
  console.log('Usage: npm run grade -- <q1|q2|q3> "student answer"');
  process.exit(1);
}

const result = await gradeAnswer(question, words.join(" "));
console.log(`Score: ${result.score}\n\n${result.raw}`);
