import { NextResponse } from "next/server";
import { q1 } from "@/lib/db";
import { renderCertificatePdf } from "@/lib/certificates";
import { setting } from "@/lib/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const cert = await q1<{ code: string; issued_at: string; final_score: number; revoked: number; student_name: string; course_title: string; instructor_name: string | null }>(
    `SELECT c.code, c.issued_at, c.final_score, c.revoked, u.name AS student_name, co.title AS course_title, i.name AS instructor_name
     FROM certificates c JOIN users u ON u.id = c.user_id JOIN courses co ON co.id = c.course_id LEFT JOIN users i ON i.id = co.instructor_id
     WHERE UPPER(c.code) = ?`,
    [decodeURIComponent(code).toUpperCase()]
  );
  if (!cert) return NextResponse.json({ error: "Certificate not found" }, { status: 404 });
  if (cert.revoked) return NextResponse.json({ error: "This certificate has been revoked" }, { status: 410 });

  const base = (await setting("certificates.base_url", process.env.APP_URL || "http://localhost:3000")).replace(/\/$/, "");
  const pdf = await renderCertificatePdf({
    studentName: cert.student_name,
    courseTitle: cert.course_title,
    instructorName: cert.instructor_name ?? "EDUVERSE",
    issuedAt: cert.issued_at,
    code: cert.code,
    finalScore: cert.final_score,
    verifyUrl: `${base}/verify/${cert.code}`
  });

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="EDUVERSE-${cert.code}.pdf"`,
      "Cache-Control": "no-store"
    }
  });
}
