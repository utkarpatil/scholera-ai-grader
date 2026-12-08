import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generateText } from "ai";
import { getModel } from "./model";
import type { Question } from "./data";

export type GradeResult = {
  score: number | null; // 0-4, or null if we couldn't read a score
  raw: string; // the model's full reply
};

// ---------- the professor's full rubric ----------
// rubric.md has one "## Q1. <question text>" section per question, with what earns 0, 1, 2, 3 and 4.
// We match a section to a question by its text, not just its id, so a new question that reuses
// an id never gets the wrong rubric. If there's no match, we fall back to the one-line summary.

const RUBRIC_PATH = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "rubric.md");
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function loadRubricSections(): Map<string, string> {
  const sections = new Map<string, string>(); // normalized question text -> rubric section
  try {
    const text = readFileSync(RUBRIC_PATH, "utf8");
    for (const section of text.split(/^## /m).slice(1)) {
      const [header, ...body] = section.split("\n");
      const questionText = header.replace(/^Q\d+\.\s*/, ""); // "Q1. Why is..." -> "Why is..."
      sections.set(normalize(questionText), body.join("\n").trim());
    }
  } catch {
    // No rubric file: every question uses its summary.
  }
  return sections;
}

const rubricSections = loadRubricSections();

export function rubricFor(question: Question): string {
  const full = rubricSections.get(normalize(question.text));
  return full ?? `What a good answer covers: ${question.rubricSummary}`;
}

// We run this exact function on answers you haven't seen.
// Change anything inside it, but keep the name, inputs, and return shape.
export async function gradeAnswer(question: Question, answer: string): Promise<GradeResult> {
  const { text } = await generateText({
    model: getModel(),
    prompt: `You are a teaching assistant grading a short answer from an intro data structures course.

Question: ${question.text}

Rubric (score 0 to 4):
${rubricFor(question)}

Student answer:
${answer}

Give a score from 0 to 4. Start your reply with the score, then explain briefly.`,
  });

  const match = text.match(/\d/);
  const score = match ? Number(match[0]) : null;
  return { score: score !== null && score <= 4 ? score : null, raw: text };
}