import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { apiError, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";
const MAX_SIZE = 5 * 1024 * 1024;

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const resumes = await getPrismaClient().resume.findMany({
      where: { userId: user.id },
      select: { id: true, fileName: true, mimeType: true, sizeBytes: true, isDefault: true, uploadedAt: true },
      orderBy: [{ isDefault: "desc" }, { uploadedAt: "desc" }],
    });
    return NextResponse.json({ resumes });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const form = await request.formData();
    const file = form.get("file");
    const makeDefault = form.get("isDefault") === "true";
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose a PDF resume to upload." }, { status: 400 });
    if (file.size < 1 || file.size > MAX_SIZE) return NextResponse.json({ error: "Resume must be smaller than 5 MB." }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    if (file.type !== "application/pdf" || bytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return NextResponse.json({ error: "Only valid PDF files are accepted." }, { status: 400 });
    }
    const prisma = getPrismaClient();
    const isDefault = makeDefault || !(await prisma.resume.count({ where: { userId: user.id } }));
    if (isDefault) await prisma.resume.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    const resume = await prisma.resume.create({
      data: {
        userId: user.id,
        fileName: file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 180) || "resume.pdf",
        storageKey: randomUUID(),
        mimeType: "application/pdf",
        sizeBytes: file.size,
        fileData: bytes,
        isDefault,
      },
      select: { id: true, fileName: true, mimeType: true, sizeBytes: true, isDefault: true, uploadedAt: true },
    });
    return NextResponse.json({ resume }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
