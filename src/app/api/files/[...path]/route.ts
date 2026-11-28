import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { mimeFor, readUpload } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Log in to download files." }, { status: 401 });
  const { path } = await params;
  const name = decodeURIComponent(path.join("/"));
  const file = await readUpload(name);
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const mime = mimeFor(name);
  const range = req.headers.get("range");
  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), file.size - 1) : file.size - 1;
      if (start <= end) {
        const chunk = file.buffer.subarray(start, end + 1);
        return new Response(new Uint8Array(chunk), {
          status: 206,
          headers: {
            "Content-Type": mime,
            "Content-Length": String(chunk.length),
            "Content-Range": `bytes ${start}-${end}/${file.size}`,
            "Accept-Ranges": "bytes",
            "Cache-Control": "private, max-age=3600"
          }
        });
      }
    }
  }

  return new Response(new Uint8Array(file.buffer), {
    headers: {
      "Content-Type": mime,
      "Content-Length": String(file.size),
      "Accept-Ranges": "bytes",
      "Content-Disposition": `inline; filename="${name.replace(/[^\w.\-]/g, "_")}"`,
      "Cache-Control": "private, max-age=3600"
    }
  });
}
