import { describe, expect, it } from "vitest";
import { rubricFor } from "../src/grader";
import { loadQuestions } from "../src/data";

describe("rubricFor", () => {
  it("gives each known question its full rubric from rubric.md", () => {
    const [q1, q2, q3] = loadQuestions();
    expect(rubricFor(q1)).toContain("**3:** Both parts are there, but one is vague");
    expect(rubricFor(q2)).toContain("Also names a downside");
    expect(rubricFor(q3)).toContain("each call has to move closer to it");
  });

  it("does not mix up rubrics between questions", () => {
    const [q1, q2] = loadQuestions();
    expect(rubricFor(q1)).not.toContain("linked list");
    expect(rubricFor(q2)).not.toContain("hash function");
  });

  it("falls back to the one-line summary for a question it has never seen", () => {
    const newQuestion = { id: "q1", text: "What is a binary search tree?", rubricSummary: "Left smaller, right bigger." };
    expect(rubricFor(newQuestion)).toBe("What a good answer covers: Left smaller, right bigger.");
  });
});