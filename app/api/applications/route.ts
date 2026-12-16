import { NextRequest, NextResponse } from "next/server";
import { apiError, cleanEmail, isEmail, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const prisma = getPrismaClient();
    const query = request.nextUrl.searchParams.get("q")?.trim();
    const status = request.nextUrl.searchParams.get("status");
    const applications = await prisma.application.findMany({
      where: {
        userId: user.id,
        ...(status ? { status: status as never } : {}),
        ...(query ? {
          OR: [
            { companySnapshot: { contains: query, mode: "insensitive" } },
            { jobTitle: { contains: query, mode: "insensitive" } },
            { recipientEmailSnapshot: { contains: query, mode: "insensitive" } },
          ],
        } : {}),
      },
      include: {
        recipient: { select: { id: true, email: true, fullName: true, company: true, roleTitle: true } },
        resume: { select: { id: true, fileName: true } },
        thread: { select: { id: true, snippet: true, lastMessageAt: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ applications });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const email = typeof body.recipientEmail === "string" ? cleanEmail(body.recipientEmail) : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const draftBody = typeof body.body === "string" ? body.body.trim() : "";
    if (!isEmail(email)) return NextResponse.json({ error: "Enter a valid recruiter email address." }, { status: 400 });
    if (!subject || subject.length > 250) return NextResponse.json({ error: "Subject is required and must be under 250 characters." }, { status: 400 });
    if (!draftBody || draftBody.length > 30000) return NextResponse.json({ error: "Email content is required and must be under 30,000 characters." }, { status: 400 });

    const prisma = getPrismaClient();
    const recipient = await prisma.recipient.upsert({
      where: { userId_email: { userId: user.id, email } },
      create: {
        userId: user.id,
        email,
        fullName: typeof body.recipientName === "string" ? body.recipientName.slice(0, 120) : null,
        company: typeof body.company === "string" ? body.company.slice(0, 160) : null,
        roleTitle: typeof body.role === "string" ? body.role.slice(0, 160) : null,
      },
      update: {
        ...(typeof body.recipientName === "string" ? { fullName: body.recipientName.slice(0, 120) } : {}),
        ...(typeof body.company === "string" ? { company: body.company.slice(0, 160) } : {}),
        ...(typeof body.role === "string" ? { roleTitle: body.role.slice(0, 160) } : {}),
      },
    });
    if (recipient.optedOutAt || recipient.status === "DO_NOT_CONTACT") {
      return NextResponse.json({ error: "This recipient has opted out and cannot be contacted." }, { status: 409 });
    }

    let resumeId: string | null = null;
    if (typeof body.resumeId === "string" && body.resumeId) {
      const resume = await prisma.resume.findFirst({ where: { id: body.resumeId, userId: user.id }, select: { id: true } });
      if (!resume) return NextResponse.json({ error: "Selected resume was not found." }, { status: 404 });
      resumeId = resume.id;
    }

    const application = await prisma.application.create({
      data: {
        userId: user.id,
        recipientId: recipient.id,
        recipientEmailSnapshot: email,
        companySnapshot: typeof body.company === "string" ? body.company.slice(0, 160) : recipient.company,
        jobTitle: typeof body.role === "string" ? body.role.slice(0, 160) : null,
        subject,
        draftBody,
        resumeId,
        status: "DRAFT",
      },
      include: { recipient: true, resume: { select: { id: true, fileName: true } } },
    });
    await prisma.auditLog.create({ data: { userId: user.id, applicationId: application.id, action: "DRAFT_CREATED" } });
    return NextResponse.json({ application }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
