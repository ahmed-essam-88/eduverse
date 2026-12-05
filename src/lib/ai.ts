import { q } from "./db";

export type AiKind = "explain" | "practice" | "summarize" | "qa" | "study_plan" | "gaps" | "explain_answer" | "feedback";

export type AiStatus = {
  available: boolean;
  baseUrl: string;
  models: string[];
  model: string | null;
  error?: string;
};

const BASE_URL = (process.env.OLLAMA_BASE_URL || "https://ahmed-essam-portfolio-tau.vercel.app").replace(/\/$/, "");
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || "llama3.2";

export class AiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiUnavailableError";
  }
}

export async function getAiStatus(): Promise<AiStatus> {
  try {
    const res = await fetch(`${BASE_URL}/api/tags`, { signal: AbortSignal.timeout(1500), cache: "no-store" });
    if (!res.ok) throw new Error(`Ollama responded ${res.status}`);
    const data = (await res.json()) as { models?: Array<{ name: string }> };
    const models = (data.models || []).map((m) => m.name);
    const preferred = process.env.OLLAMA_MODEL;
    const model = preferred && models.includes(preferred) ? preferred : models[0] ?? null;
    return { available: models.length > 0, baseUrl: BASE_URL, models, model };
  } catch (err) {
    return {
      available: false,
      baseUrl: BASE_URL,
      models: [],
      model: null,
      error: err instanceof Error ? err.message : "AI server unreachable"
    };
  }
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function aiChat(messages: ChatMessage[], opts: { model?: string; temperature?: number; json?: boolean } = {}): Promise<{ content: string; model: string }> {
  const status = await getAiStatus();
  if (!status.available) {
    throw new AiUnavailableError(
      `The local AI model is not running at ${BASE_URL}. Start Ollama (ollama serve) and pull a model (ollama pull ${DEFAULT_MODEL}), then retry.`
    );
  }
  const model = opts.model || status.model || DEFAULT_MODEL;
  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(120000),
    body: JSON.stringify({
      model,
      stream: false,
      options: { temperature: opts.temperature ?? 0.4 },
      ...(opts.json ? { format: "json" } : {}),
      messages
    })
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new AiUnavailableError(`AI request failed (${res.status}). ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as { message?: { content?: string } };
  const content = data.message?.content?.trim();
  if (!content) throw new AiUnavailableError("The AI model returned an empty response.");
  return { content, model };
}

const SYSTEM_PROMPTS: Record<AiKind, string> = {
  explain:
    "You are EDUVERSE's AI learning assistant. Explain the requested concept in clear, simple language for a student. Use short paragraphs, a concrete example, and finish with one check-your-understanding question. Never invent facts about the course; if the request is outside the provided course context, say so.",
  practice:
    "You are EDUVERSE's assessment assistant. Generate practice questions that test understanding of the provided course material. Return ONLY valid JSON: an array of objects with keys type (mcq|true_false|short_answer), prompt, options (array of 4 strings for mcq, empty otherwise), correct_answer, explanation, points. Do not include answers that are not supported by the material.",
  summarize:
    "You are EDUVERSE's study assistant. Summarize the provided course material into a study sheet: key ideas as bullets, definitions, and 3 likely exam questions. Stay strictly within the material.",
  qa:
    "You are EDUVERSE's course assistant. Answer the student's question using ONLY the provided course context. If the context does not contain the answer, say that the course material does not cover it and suggest which lesson to review. Cite the lesson titles you used.",
  study_plan:
    "You are EDUVERSE's study coach. Build a realistic weekly study plan from the student's actual course list, progress and quiz results. Be specific about which course and lesson to work on and why. Do not invent progress data.",
  gaps:
    "You are EDUVERSE's learning analyst. Using the student's real quiz and assignment results, identify weak topics and recommend specific lessons. Only reason from the data provided. If data is thin, say so.",
  explain_answer:
    "You are EDUVERSE's tutor. Explain why the student's answer to a quiz question was wrong and how to reach the correct answer. Be encouraging and specific.",
  feedback:
    "You are EDUVERSE's teaching assistant. Draft constructive feedback on a student's assignment submission. The instructor will review and edit it before it is shown to the student. Never assign a grade."
};

export type CourseContext = { lessonTitle: string; content: string };

export function buildContextBlock(chunks: CourseContext[]): string {
  if (!chunks.length) return "(no course material available)";
  return chunks
    .map((c, i) => `[Lesson ${i + 1}: ${c.lessonTitle}]\n${c.content.slice(0, 1800)}`)
    .join("\n\n");
}

/** Very small keyword retriever over lesson text. No external embeddings service needed. */
export async function retrieveCourseContext(courseId: string, query: string, limit = 4): Promise<CourseContext[]> {
  const rows = await q<{ title: string; content: string | null }>(
    "SELECT title, content FROM lessons WHERE course_id = ? AND content IS NOT NULL AND content <> '' ORDER BY position ASC",
    [courseId]
  );
  if (!rows.length) return [];
  const terms = query
    .toLowerCase()
    .split(/[^\p{Letter}\p{Number}]+/u)
    .filter((t) => t.length > 2)
    .slice(0, 12);
  const scored = rows.map((row) => {
    const text = `${row.title} ${row.content}`.toLowerCase();
    let score = 0;
    for (const term of terms) {
      const matches = text.split(term).length - 1;
      score += matches;
    }
    return { row, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const chosen = scored.filter((s) => s.score > 0).slice(0, limit);
  const list = chosen.length ? chosen : scored.slice(0, Math.min(limit, 2));
  return list.map((s) => ({ lessonTitle: s.row.title, content: s.row.content || "" }));
}

export function buildMessages(kind: AiKind, userPrompt: string, context?: string): ChatMessage[] {
  const system = SYSTEM_PROMPTS[kind];
  const contextBlock = context ? `\n\nCOURSE CONTEXT:\n${context}` : "";
  return [
    { role: "system", content: system + contextBlock },
    { role: "user", content: userPrompt }
  ];
}

export async function recordUsage(userId: string): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  const existing = await q<{ id: string; count: number }>("SELECT id, count FROM ai_usage WHERE user_id = ? AND day = ?", [userId, day]);
  if (existing.length) {
    await q("UPDATE ai_usage SET count = count + 1 WHERE id = ?", [existing[0].id]);
  } else {
    await q("INSERT INTO ai_usage (id, user_id, day, count) VALUES (?,?,?,?)", [crypto.randomUUID(), userId, day, 1]);
  }
}

export async function usageToday(userId: string): Promise<number> {
  const day = new Date().toISOString().slice(0, 10);
  const rows = await q<{ count: number }>("SELECT count FROM ai_usage WHERE user_id = ? AND day = ?", [userId, day]);
  return Number(rows[0]?.count ?? 0);
}
