import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { APICallError, generateText, jsonSchema, Output, RetryError } from "ai";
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
// ---------- strict answer format ----------
// The model must fill in a form: { score, explanation }. We then check the score ourselves:
// it must be a whole number from 0 to 4. "2.5" or "7" is rejected, never rounded or guessed.

type Grade = { score: number; explanation: string };

const gradeSchema = jsonSchema<Grade>({
  type: "object",
  properties: {
    score: { type: "integer", description: "Whole number from 0 to 4. No half points." },
    explanation: { type: "string", description: "One or two sentences explaining the score." },
  },
  required: ["score", "explanation"],
});

const isValidScore = (s: unknown): s is number => Number.isInteger(s) && (s as number) >= 0 && (s as number) <= 4;

const MAX_ATTEMPTS = 2; // if the reply is unusable, ask once more; after that, give up (score null)

// We run this exact function on answers you haven't seen.
// Change anything inside it, but keep the name, inputs, and return shape.
export async function gradeAnswer(question: Question, answer: string): Promise<GradeResult> {
  const prompt = `You are a teaching assistant grading a short answer from an intro data structures course.

Question: ${question.text}

Rubric (score 0 to 4):
${rubricFor(question)}

Student answer:
${answer}

Give a whole-number score from 0 to 4 (no half points) and a brief explanation.`;

  let raw = "";
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const { output, text } = await generateText({
        model: getModel(),
        output: Output.object({ schema: gradeSchema }),
        prompt,
      });
      raw = text;
      if (isValidScore(output.score)) return { score: output.score, raw };
      // Parsed, but the score is not 0-4 (e.g. 2.5): try again.
    } catch (err) {
      // Network or server problems are not our call to make: let the caller retry or report them.
      if (APICallError.isInstance(err) || RetryError.isInstance(err)) throw err;
      // Otherwise the reply wasn't valid JSON for our form: try again.
      raw = String((err as Error).message ?? err);
    }
  }
  // Never guess. A null score means "a human needs to grade this one".
  return { score: null, raw };
}