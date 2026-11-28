import { NextResponse } from "next/server";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const search = (url.searchParams.get("q") || "").trim().toLowerCase();
  const category = url.searchParams.get("category") || "";
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") || 20)));
  const filters = ["c.status = 'published'"];
  const args: unknown[] = [];
  if (search) {
    filters.push("(LOWER(c.title) LIKE ? OR LOWER(c.subtitle) LIKE ?)");
    args.push(`%${search}%`, `%${search}%`);
  }
  if (category) {
    filters.push("cat.slug = ?");
    args.push(category);
  }
  args.push(limit);
  const rows = await q<{ id: string; slug: string; title: string; subtitle: string | null; level: string; duration_minutes: number; lesson_count: number; instructor: string | null; category: string | null }>(
    `SELECT c.id, c.slug, c.title, c.subtitle, c.level, c.duration_minutes, u.name AS instructor, cat.name AS category,
       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count
     FROM courses c LEFT JOIN users u ON u.id = c.instructor_id LEFT JOIN categories cat ON cat.id = c.category_id
     WHERE ${filters.join(" AND ")} ORDER BY c.published_at DESC LIMIT ?`,
    args
  );
  return NextResponse.json({ count: rows.length, courses: rows });
}
