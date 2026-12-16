import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };
export const runtime = "nodejs";

export async function GET(_request: NextRequest, context: Context) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await context.params;
    const resume = await getPrismaClient().resume.findFirst({
      where: { id, userId: user.id },
      select: { fileName: true, mimeType: true, fileData: true },
    });
    if (!resume || !resume.fileData) return NextResponse.json({ error: "Resume not found." }, { status: 404 });
    const fileName = encodeURIComponent(resume.fileName);
    return new Response(Buffer.from(resume.fileData), {
      headers: {
        "Content-Type": resume.mimeType,
        "Content-Disposition": "attachment; filename*=UTF-8''" + fileName,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not download this resume." }, { status: 500 });
  }
}
