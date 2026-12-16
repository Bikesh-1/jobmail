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
    const body = await request.json();
    const prisma = getPrismaClient();
    const existing = await prisma.emailTemplate.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Template not found." }, { status: 404 });
    const template = await prisma.emailTemplate.update({
      where: { id },
      data: {
        ...(typeof body.name === "string" ? { name: body.name.trim().slice(0, 100) } : {}),
        ...(typeof body.subject === "string" ? { subject: body.subject.trim().slice(0, 250) } : {}),
        ...(typeof body.body === "string" ? { body: body.body.slice(0, 30000) } : {}),
        ...(typeof body.signature === "string" ? { signature: body.signature.slice(0, 4000) } : {}),
        ...(typeof body.isDefault === "boolean" ? { isDefault: body.isDefault } : {}),
      },
    });
    return NextResponse.json({ template });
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
    const existing = await prisma.emailTemplate.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Template not found." }, { status: 404 });
    await prisma.emailTemplate.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}
