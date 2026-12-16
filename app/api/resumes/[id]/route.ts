import { NextRequest, NextResponse } from "next/server";
import { apiError, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await context.params;
    const prisma = getPrismaClient();
    const existing = await prisma.resume.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Resume not found." }, { status: 404 });
    const body = await request.json().catch(() => ({}));
    if (body.isDefault !== true) return NextResponse.json({ error: "Only setting the default resume is supported." }, { status: 400 });
    await prisma.resume.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    const resume = await prisma.resume.update({
      where: { id },
      data: { isDefault: true },
      select: { id: true, fileName: true, sizeBytes: true, isDefault: true, uploadedAt: true },
    });
    return NextResponse.json({ resume });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await context.params;
    const prisma = getPrismaClient();
    const existing = await prisma.resume.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Resume not found." }, { status: 404 });
    await prisma.resume.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}
