import { NextRequest, NextResponse } from "next/server";
import {
  apiError,
  cleanEmail,
  isEmail,
  requireUser,
  sameOriginAllowed,
  originError,
} from "@/lib/api";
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
      include: {
        recipient: true,
        resume: { select: { id: true, fileName: true } },
        thread: { include: { messages: { orderBy: { createdAt: "asc" } } } },
        job: { select: { id: true, title: true, company: true, location: true, jobUrl: true } },
      },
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
    const existing = await prisma.application.findFirst({
      where: { id, userId: user.id },
      select: { id: true, status: true, jobId: true },
    });
    if (!existing) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    if (existing.status === "SENDING") {
      return NextResponse.json({ error: "This application is currently being sent and cannot be changed." }, { status: 409 });
    }
    if (body.status && !allowedStatuses.includes(body.status)) {
      return NextResponse.json({ error: "Invalid application status." }, { status: 400 });
    }
    if (body.status === "SENT" || body.status === "SENDING") {
      return NextResponse.json({ error: "Email delivery status is controlled by the send workflow." }, { status: 400 });
    }
    if ((body.status === "DRAFT" || body.status === "READY") && existing.status !== "DRAFT" && existing.status !== "READY") {
      return NextResponse.json({ error: "A sent application cannot be reset to a draft." }, { status: 409 });
    }

    const isEditingMessage =
      body.recipientEmail !== undefined ||
      body.resumeId !== undefined ||
      body.subject !== undefined ||
      body.body !== undefined ||
      body.company !== undefined ||
      body.jobTitle !== undefined;

    if (isEditingMessage && existing.status !== "DRAFT" && existing.status !== "READY") {
      return NextResponse.json({ error: "Only draft applications can be edited." }, { status: 409 });
    }

    let recipientFields: { recipientId?: string; recipientEmailSnapshot?: string } = {};
    if (body.recipientEmail !== undefined) {
      const email = typeof body.recipientEmail === "string" ? cleanEmail(body.recipientEmail) : "";
      if (!isEmail(email)) {
        return NextResponse.json({ error: "Enter a valid recruiter email address." }, { status: 400 });
      }
      const recipient = await prisma.recipient.upsert({
        where: { userId_email: { userId: user.id, email } },
        create: {
          userId: user.id,
          email,
          company: typeof body.company === "string" ? body.company.slice(0, 160) : null,
          roleTitle: typeof body.jobTitle === "string" ? body.jobTitle.slice(0, 160) : null,
        },
        update: {
          ...(typeof body.company === "string" ? { company: body.company.slice(0, 160) } : {}),
          ...(typeof body.jobTitle === "string" ? { roleTitle: body.jobTitle.slice(0, 160) } : {}),
        },
      });
      if (recipient.optedOutAt || recipient.status === "DO_NOT_CONTACT") {
        return NextResponse.json({ error: "This recruiter has opted out and cannot be contacted." }, { status: 409 });
      }
      recipientFields = { recipientId: recipient.id, recipientEmailSnapshot: email };
    }

    let jobFields: { jobId?: string | null } = {};
    if (body.jobId !== undefined) {
      if (body.jobId === null || body.jobId === "") {
        jobFields = { jobId: null };
      } else if (typeof body.jobId === "string") {
        const job = await prisma.job.findFirst({
          where: { id: body.jobId, userId: user.id },
          select: { id: true },
        });
        if (!job) return NextResponse.json({ error: "Selected job was not found." }, { status: 404 });
        jobFields = { jobId: job.id };
      } else {
        return NextResponse.json({ error: "Invalid saved job selection." }, { status: 400 });
      }
    }

    let resumeFields: { resumeId?: string | null } = {};
    if (body.resumeId !== undefined) {
      if (body.resumeId === null || body.resumeId === "") {
        resumeFields = { resumeId: null };
      } else if (typeof body.resumeId === "string") {
        const resume = await prisma.resume.findFirst({
          where: { id: body.resumeId, userId: user.id },
          select: { id: true },
        });
        if (!resume) return NextResponse.json({ error: "Selected resume was not found." }, { status: 404 });
        resumeFields = { resumeId: resume.id };
      } else {
        return NextResponse.json({ error: "Invalid resume selection." }, { status: 400 });
      }
    }

    const application = await prisma.application.update({
      where: { id },
      data: {
        ...recipientFields,
        ...resumeFields,
        ...jobFields,
        ...(typeof body.status === "string" ? { status: body.status } : {}),
        ...(typeof body.jobTitle === "string" ? { jobTitle: body.jobTitle.slice(0, 160) } : {}),
        ...(typeof body.company === "string" ? { companySnapshot: body.company.slice(0, 160) } : {}),
        ...(typeof body.subject === "string" ? { subject: body.subject.slice(0, 250) } : {}),
        ...(typeof body.body === "string" ? { draftBody: body.body.slice(0, 30000) } : {}),
        lastActivityAt: new Date(),
      },
      include: { recipient: true, resume: { select: { id: true, fileName: true } }, job: { select: { id: true, title: true, company: true, location: true, jobUrl: true } } },
    });
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        applicationId: id,
        action: "APPLICATION_UPDATED",
        details: { fields: Object.keys(body) },
      },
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
    const existing = await prisma.application.findFirst({
      where: { id, userId: user.id },
      select: { id: true, status: true },
    });
    if (!existing) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    if (existing.status === "SENDING") {
      return NextResponse.json({ error: "This application is currently being sent and cannot be deleted." }, { status: 409 });
    }
    await prisma.application.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}
