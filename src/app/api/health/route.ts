import { NextResponse } from "next/server";
import { count, dialect } from "@/lib/db";
import { getAiStatus } from "@/lib/ai";

export const dynamic = "force-dynamic";

export async function GET() {
  let database = "ok";
  try {
    await count("SELECT COUNT(*) AS n FROM users");
  } catch {
    database = "error";
  }
  const ai = await getAiStatus();
  return NextResponse.json({
    status: database === "ok" ? "ok" : "degraded",
    database,
    dialect: dialect(),
    ai: ai.available ? "available" : "offline",
    aiModel: ai.model,
    time: new Date().toISOString()
  });
}
