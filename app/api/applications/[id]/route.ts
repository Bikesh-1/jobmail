import { NextRequest, NextResponse } from "next/server";
import { apiError, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };
const allowedStatuses = ["DRAFT", "READY", "SENT", "REPLIED", "INTERVIEW", "OFFER", "REJECTED", "WITHDRAWN"];

export async function GET(_request: NextRequest, context: Context) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await context.params;
    const application = await getPrismaClient().application.findFirst({
      where: { id, userId: user.id },
      include: { recipient: true, resume: { select: { id: true, fileName: true } }, thread: { include: { messages: { orderBy: { createdAt: "asc" } } } } },
    });
    if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    return NextResponse.json({ application });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await context.params;
    const body = await request.json();
    const prisma = getPrismaClient();
    const existing = await prisma.application.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    if (body.status && !allowedStatuses.includes(body.status)) {
      return NextResponse.json({ error: "Invalid application status." }, { status: 400 });
    }
    const application = await prisma.application.update({
      where: { id },
      data: {
        ...(typeof body.status === "string" ? { status: body.status } : {}),
        ...(typeof body.jobTitle === "string" ? { jobTitle: body.jobTitle.slice(0, 160) } : {}),
        ...(typeof body.company === "string" ? { companySnapshot: body.company.slice(0, 160) } : {}),
        ...(typeof body.subject === "string" ? { subject: body.subject.slice(0, 250) } : {}),
        ...(typeof body.body === "string" ? { draftBody: body.body.slice(0, 30000) } : {}),
        lastActivityAt: new Date(),
      },
      include: { recipient: true },
    });
    await prisma.auditLog.create({
      data: { userId: user.id, applicationId: id, action: "APPLICATION_UPDATED", details: { fields: Object.keys(body) } },
    });
    return NextResponse.json({ application });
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
    const existing = await prisma.application.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    await prisma.application.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}
