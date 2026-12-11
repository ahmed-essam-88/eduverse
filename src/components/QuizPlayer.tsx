"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Clock } from "lucide-react";
import { useLang } from "@/lib/useLang";
import { t } from "@/lib/i18n";

export type PlayQuestion = { id: string; type: string; prompt: string; options: string[]; points: number };

export function QuizPlayer({ quizId, attemptId, courseId, questions, expiresAt, maxScore }: {
  quizId: string; attemptId: string; courseId: string; questions: PlayQuestion[]; expiresAt: string; maxScore: number;
}) {
  const lang = useLang();
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [remaining, setRemaining] = useState(() => Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));
  const [focusLoss, setFocusLoss] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitted = useRef(false);

  useEffect(() => {
    const tick = setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(tick);
  }, []);

  const submit = useMemo(
    () => async () => {
      if (submitted.current) return;
      submitted.current = true;
      setSubmitting(true);
      setError(null);
      try {
        const res = await fetch(`/api/attempts/${attemptId}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            focusLossCount: focusLoss,
            answers: questions.map((q) => ({ questionId: q.id, answer: answers[q.id] ?? null }))
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not submit the attempt");
        router.push(`/learn/${courseId}/quiz/${quizId}/result/${attemptId}`);
      } catch (err) {
        submitted.current = false;
        setSubmitting(false);
        setError(err instanceof Error ? err.message : "Could not submit");
      }
    },
    [answers, attemptId, courseId, focusLoss, questions, quizId, router]
  );

  useEffect(() => {
    if (remaining === 0 && !submitted.current) {
      void submit();
    }
  }, [remaining, submit]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && !submitted.current) setFocusLoss((n) => n + 1);
    };
    const onBlur = () => {
      if (!submitted.current) setFocusLoss((n) => n + 1);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const answered = Object.values(answers).filter((v) => v.trim()).length;

  return (
    <div className="space-y-4">
      <div className="card sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Clock className="h-4 w-4 text-brand-500" />
          <span className={remaining < 60 ? "text-red-600" : ""}>{String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")} left</span>
        </div>
        <div className="text-sm text-slate-500">{answered} of {questions.length} answered · {maxScore} points</div>
        <button onClick={submit} disabled={submitting} className="btn-primary btn-sm">{submitting ? "Submitting…" : "Submit attempt"}</button>
      </div>

      {focusLoss > 0 ? (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4" />
          <span>This attempt recorded {focusLoss} time{focusLoss > 1 ? "s" : ""} when the exam window lost focus. This is stored with the attempt for integrity review; your instructor sees the count, not your activity.</span>
        </div>
      ) : null}

      {questions.map((q, index) => (
        <div key={q.id} className="card p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold text-ink">
              <span className="mr-2 text-slate-400">{index + 1}.</span>
              {q.prompt}
            </p>
            <span className="shrink-0 text-xs text-slate-400">{q.points} pt</span>
          </div>
          <div className="mt-3 space-y-2">
            {q.type === "short_answer" ? (
              <textarea
                className="input min-h-[90px]"
                placeholder={t(lang, "Type your answer", "اكتب إجابتك")}
                value={answers[q.id] ?? ""}
                onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
              />
            ) : (
              (q.type === "true_false" && q.options.length === 0 ? ["true", "false"] : q.options).map((option) => (
                <label key={option} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
                  <input
                    type="radio"
                    name={q.id}
                    value={option}
                    checked={answers[q.id] === option}
                    onChange={() => setAnswers((a) => ({ ...a, [q.id]: option }))}
                    className="h-4 w-4 accent-brand-500"
                  />
                  <span className="text-slate-700">{option}</span>
                </label>
              ))
            )}
          </div>
        </div>
      ))}

      {error ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

      <div className="flex justify-end">
        <button onClick={submit} disabled={submitting} className="btn-primary">{submitting ? "Submitting…" : "Submit attempt"}</button>
      </div>
    </div>
  );
}
