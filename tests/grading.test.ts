import { describe, expect, it } from "vitest";
import { gradeAnswers, isPassed, normalizeAnswer, seededShuffle, type GradableQuestion } from "@/lib/grading";

const questions: GradableQuestion[] = [
  { id: "q1", type: "mcq", points: 2, correct_answer: "Overfitting", options: ["Overfitting", "Underfitting"] },
  { id: "q2", type: "true_false", points: 1, correct_answer: "false", options: ["true", "false"] },
  { id: "q3", type: "short_answer", points: 3, correct_answer: "Because the majority class dominates", options: [] }
];

describe("gradeAnswers", () => {
  it("awards points for correct objective answers and ignores case and whitespace", () => {
    const summary = gradeAnswers(questions, [
      { questionId: "q1", answer: "  overfitting " },
      { questionId: "q2", answer: "FALSE" },
      { questionId: "q3", answer: "some written answer" }
    ]);
    expect(summary.score).toBe(3);
    expect(summary.maxScore).toBe(6);
    expect(summary.percentage).toBe(50);
  });

  it("flags written answers for manual grading instead of guessing", () => {
    const summary = gradeAnswers(questions, [{ questionId: "q3", answer: "text" }]);
    expect(summary.needsManual).toBe(true);
    const short = summary.results.find((r) => r.questionId === "q3");
    expect(short?.points).toBe(0);
    expect(short?.isCorrect).toBeNull();
  });

  it("treats an empty answer as wrong, not correct", () => {
    const summary = gradeAnswers(questions, [{ questionId: "q2", answer: "" }]);
    const result = summary.results.find((r) => r.questionId === "q2");
    expect(result?.isCorrect).toBe(false);
  });

  it("handles an attempt with no answers", () => {
    const summary = gradeAnswers(questions, []);
    expect(summary.score).toBe(0);
    expect(summary.maxScore).toBe(6);
  });
});

describe("isPassed", () => {
  it("compares the rounded percentage against the pass mark", () => {
    expect(isPassed(7, 10, 70)).toBe(true);
    expect(isPassed(6, 10, 70)).toBe(false);
    expect(isPassed(0, 0, 70)).toBe(false);
  });
});

describe("normalizeAnswer", () => {
  it("normalises case and whitespace", () => {
    expect(normalizeAnswer("  True \n")).toBe("true");
    expect(normalizeAnswer(null)).toBe("");
  });
});

describe("seededShuffle", () => {
  it("is deterministic for the same attempt seed", () => {
    const a = seededShuffle([1, 2, 3, 4, 5, 6, 7, 8], "attempt-1");
    const b = seededShuffle([1, 2, 3, 4, 5, 6, 7, 8], "attempt-1");
    expect(a).toEqual(b);
  });

  it("does not lose or duplicate items", () => {
    const input = Array.from({ length: 20 }, (_, i) => i);
    const output = seededShuffle(input, "attempt-2");
    expect([...output].sort((x, y) => x - y)).toEqual(input);
  });
});
