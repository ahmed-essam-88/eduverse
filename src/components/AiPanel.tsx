"use client";

import { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";

const KINDS = [
  { value: "explain", label: "Explain a concept" },
  { value: "qa", label: "Ask about this course" },
  { value: "summarize", label: "Summarize the material" },
  { value: "practice", label: "Generate practice questions" },
  { value: "study_plan", label: "Build a study plan" },
  { value: "gaps", label: "Find my learning gaps" }
];

export function AiPanel({ courseId, lessonId, compact }: { courseId?: string; lessonId?: string; compact?: boolean }) {
  const [kind, setKind] = useState("explain");
  const [prompt, setPrompt] = useState("");
  const [output, setOutput] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    setError(null);
    setOutput(null);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, prompt, courseId, lessonId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setOutput(data.output as string);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={compact ? "" : "card p-5"}>
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600"><Sparkles className="h-4 w-4" /></span>
        <div>
          <p className="text-sm font-bold text-ink">Study assistant</p>
          <p className="text-xs text-slate-500">Grounded in this course. Runs on your own local model.</p>
        </div>
      </div>
      <div className="mt-4 space-y-3">
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
          {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
        <textarea
          className="input min-h-[90px]"
          placeholder={kind === "study_plan" ? "What are you preparing for, and how many hours a week do you have?" : "What would you like help with?"}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <button onClick={run} disabled={loading || prompt.trim().length < 2} className="btn-primary w-full">
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Thinking…</> : "Ask EDUVERSE"}
        </button>
      </div>
      {error ? (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
          <p className="font-semibold">The assistant is not available right now</p>
          <p className="mt-1">{error}</p>
        </div>
      ) : null}
      {output ? (
        <div className="mt-4 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">{output}</div>
      ) : null}
    </div>
  );
}
