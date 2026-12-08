import { readFileSync } from "node:fs";

export type Question = {
  id: string;
  text: string;
  rubricSummary: string;
};

export type StudentAnswer = {
  id: string;
  questionId: string;
  answer: string;
  professorScore: number;
};

export function loadQuestions(path = "data/questions.json"): Question[] {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function loadAnswers(path = "data/answers.jsonl"): StudentAnswer[] {
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line));
}
