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
    const rawEmails = Array.isArray(body.recipientEmails)
      ? body.recipientEmails
      : [body.recipientEmail];
    const emails = Array.from(new Set(
      rawEmails
        .filter((value: unknown): value is string => typeof value === "string")
        .map((value: string) => cleanEmail(value))
        .filter(Boolean)
    ));
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const draftBody = typeof body.body === "string" ? body.body.trim() : "";

    if (emails.length === 0) {
      return NextResponse.json({ error: "Add at least one recruiter email address." }, { status: 400 });
    }
    if (emails.length > 25) {
      return NextResponse.json({ error: "You can add up to 25 recipients at a time." }, { status: 400 });
    }
    const invalidEmails = emails.filter((email: string) => !isEmail(email));
    if (invalidEmails.length) {
      return NextResponse.json({ error: "Invalid email address(es): " + invalidEmails.join(", ") }, { status: 400 });
    }
    if (!subject || subject.length > 250) {
      return NextResponse.json({ error: "Subject is required and must be under 250 characters." }, { status: 400 });
    }
    if (!draftBody || draftBody.length > 30000) {
      return NextResponse.json({ error: "Email content is required and must be under 30,000 characters." }, { status: 400 });
    }

    const prisma = getPrismaClient();
    let jobId: string | null = null;
    if (body.jobId !== undefined && body.jobId !== null && body.jobId !== "") {
      if (typeof body.jobId !== "string") {
        return NextResponse.json({ error: "Invalid saved job selection." }, { status: 400 });
      }
      const job = await prisma.job.findFirst({
        where: { id: body.jobId, userId: user.id },
        select: { id: true },
      });
      if (!job) return NextResponse.json({ error: "Selected job was not found." }, { status: 404 });
      jobId = job.id;
    }

    let resumeId: string | null = null;
    if (typeof body.resumeId === "string" && body.resumeId) {
      const resume = await prisma.resume.findFirst({
        where: { id: body.resumeId, userId: user.id },
        select: { id: true },
      });
      if (!resume) return NextResponse.json({ error: "Selected resume was not found." }, { status: 404 });
      resumeId = resume.id;
    }

    const blockedRecipients = await prisma.recipient.findMany({
      where: {
        userId: user.id,
        email: { in: emails },
        OR: [
          { optedOutAt: { not: null } },
          { status: "DO_NOT_CONTACT" },
        ],
      },
      select: { email: true },
    });
    if (blockedRecipients.length) {
      return NextResponse.json({
        error: "These recipients have opted out and were not added: " +
          blockedRecipients.map((recipient: { email: string }) => recipient.email).join(", "),
      }, { status: 409 });
    }

    const applications: Array<{ id: string; recipientEmailSnapshot: string }> = [];
    for (const email of emails) {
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
        return NextResponse.json({
          error: "This recipient has opted out and cannot be contacted: " + email,
        }, { status: 409 });
      }

      const application = await prisma.application.create({
        data: {
          userId: user.id,
          recipientId: recipient.id,
          jobId,
          recipientEmailSnapshot: email,
          companySnapshot: typeof body.company === "string" ? body.company.slice(0, 160) : recipient.company,
          jobTitle: typeof body.role === "string" ? body.role.slice(0, 160) : null,
          subject,
          draftBody,
          resumeId,
          status: "DRAFT",
        },
        include: {
          recipient: true,
          resume: { select: { id: true, fileName: true } },
          job: { select: { id: true, title: true, company: true, jobUrl: true } },
        },
      });
      applications.push(application);
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          applicationId: application.id,
          action: "DRAFT_CREATED",
          details: { batchSize: emails.length },
        },
      });
    }

    return NextResponse.json({
      application: applications[0],
      applications,
      createdCount: applications.length,
    }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
