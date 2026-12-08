import { generateText } from "ai";
import { getModel } from "./model";
import type { Question } from "./data";

export type GradeResult = {
  score: number | null; // 0-4, or null if we couldn't read a score
  raw: string; // the model's full reply
};

// We run this exact function on answers you haven't seen.
// Change anything inside it, but keep the name, inputs, and return shape.
export async function gradeAnswer(question: Question, answer: string): Promise<GradeResult> {
  const { text } = await generateText({
    model: getModel(),
    prompt: `You are a teaching assistant grading a short answer from an intro data structures course.

Question: ${question.text}
What a good answer covers: ${question.rubricSummary}

Student answer:
${answer}

Give a score from 0 to 4. Start your reply with the score, then explain briefly.`,
  });

  const match = text.match(/\d/);
  const score = match ? Number(match[0]) : null;
  return { score: score !== null && score <= 4 ? score : null, raw: text };
}
