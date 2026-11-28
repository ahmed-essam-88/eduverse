export type QuestionType = "mcq" | "true_false" | "short_answer";

export type GradableQuestion = {
  id: string;
  type: QuestionType;
  points: number;
  correct_answer: string | null;
  options: string[];
};

export type SubmittedAnswer = { questionId: string; answer: string | null };

export type QuestionResult = {
  questionId: string;
  isCorrect: boolean | null;
  points: number;
  needsManual: boolean;
  correctAnswer: string | null;
};

export type GradeSummary = {
  results: QuestionResult[];
  score: number;
  maxScore: number;
  needsManual: boolean;
  percentage: number;
};

export function normalizeAnswer(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function gradeAnswers(questions: GradableQuestion[], answers: SubmittedAnswer[]): GradeSummary {
  const byId = new Map(answers.map((a) => [a.questionId, a.answer]));
  let score = 0;
  let maxScore = 0;
  let needsManual = false;
  const results: QuestionResult[] = questions.map((question) => {
    maxScore += question.points;
    const answer = byId.get(question.id) ?? null;
    if (question.type === "short_answer") {
      needsManual = true;
      return { questionId: question.id, isCorrect: null, points: 0, needsManual: true, correctAnswer: question.correct_answer };
    }
    const correct = normalizeAnswer(question.correct_answer) === normalizeAnswer(answer) && normalizeAnswer(answer) !== "";
    if (correct) score += question.points;
    return { questionId: question.id, isCorrect: correct, points: correct ? question.points : 0, needsManual: false, correctAnswer: question.correct_answer };
  });
  return {
    results,
    score,
    maxScore,
    needsManual,
    percentage: maxScore ? Math.round((score / maxScore) * 100) : 0
  };
}

export function isPassed(score: number, maxScore: number, passScore: number): boolean {
  if (!maxScore) return false;
  return Math.round((score / maxScore) * 100) >= passScore;
}

/** Deterministic shuffle so a reloaded exam keeps the same order for that attempt. */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rand = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return Math.abs(h) / 2147483647;
  };
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
