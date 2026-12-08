import { describe, expect, it, vi } from "vitest";

// Swap the real model call for a fake reply so tests don't need an API key.
vi.mock("ai", () => ({
  generateText: vi.fn(async () => ({ text: "3 - covers hashing but not collisions." })),
}));

const { gradeAnswer } = await import("../src/grader");

const question = { id: "q1", text: "Why is a hash table lookup usually fast?", rubricSummary: "hashing, collisions" };

describe("gradeAnswer", () => {
  it("reads the score from the model's reply", async () => {
    const result = await gradeAnswer(question, "some answer");
    expect(result.score).toBe(3);
  });
});
