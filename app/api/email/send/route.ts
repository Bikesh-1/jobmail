import { NextRequest, NextResponse } from "next/server";
import { apiError, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getMailboxAccessToken, sendGmailMessage } from "@/lib/gmail";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const applicationId = typeof body.applicationId === "string" ? body.applicationId : "";
    if (!applicationId) return NextResponse.json({ error: "Application draft is required." }, { status: 400 });

    const prisma = getPrismaClient();
    const [application, mailbox, settings] = await Promise.all([
      prisma.application.findFirst({
        where: { id: applicationId, userId: user.id },
        include: { recipient: true, resume: { select: { id: true, fileName: true, mimeType: true, fileData: true } } },
      }),
      prisma.connectedMailbox.findFirst({ where: { userId: user.id, provider: "GMAIL", status: "CONNECTED" } }),
      prisma.userSettings.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} }),
    ]);

    if (!application) return NextResponse.json({ error: "Application draft not found." }, { status: 404 });
    if (application.status !== "DRAFT" && application.status !== "READY") {
      return NextResponse.json({ error: "Only saved drafts can be sent. This application has already been processed." }, { status: 409 });
    }
    if (application.recipient.optedOutAt) return NextResponse.json({ error: "This recruiter has opted out and cannot be contacted." }, { status: 409 });
    if (!mailbox) return NextResponse.json({ error: "Connect a Gmail mailbox in Settings before sending." }, { status: 409 });
    if (!application.draftBody?.trim() || !application.subject.trim()) {
      return NextResponse.json({ error: "The email subject and body are required." }, { status: 400 });
    }

    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const sentToday = await prisma.emailMessage.count({
      where: {
        direction: "OUTBOUND",
        sendStatus: "SENT",
        createdAt: { gte: dayStart },
        thread: { mailboxId: mailbox.id },
      },
    });
    if (sentToday >= settings.dailySendLimit) {
      return NextResponse.json({ error: "You have reached your daily send limit. Change it in Settings or try tomorrow." }, { status: 429 });
    }

    const accessToken = await getMailboxAccessToken(mailbox);
    const sent = await sendGmailMessage({
      accessToken,
      from: mailbox.email,
      to: application.recipientEmailSnapshot,
      subject: application.subject,
      text: application.draftBody,
      attachment: application.resume?.fileData
        ? {
            fileName: application.resume.fileName,
            mimeType: application.resume.mimeType,
            data: new Uint8Array(application.resume.fileData),
          }
        : null,
    });

    const thread = await prisma.emailThread.upsert({
      where: { mailboxId_providerThreadId: { mailboxId: mailbox.id, providerThreadId: sent.threadId } },
      create: {
        mailboxId: mailbox.id,
        applicationId: application.id,
        providerThreadId: sent.threadId,
        subject: application.subject,
        snippet: application.draftBody.slice(0, 400),
        lastMessageAt: new Date(),
      },
      update: {
        applicationId: application.id,
        subject: application.subject,
        snippet: application.draftBody.slice(0, 400),
        lastMessageAt: new Date(),
      },
    });

    await prisma.emailMessage.create({
      data: {
        threadId: thread.id,
        providerMessageId: sent.id,
        direction: "OUTBOUND",
        sendStatus: "SENT",
        fromAddress: mailbox.email,
        toAddresses: [application.recipientEmailSnapshot],
        subject: application.subject,
        textBody: application.draftBody,
        sentAt: new Date(),
      },
    });

    await prisma.application.update({
      where: { id: application.id },
      data: { status: "SENT", mailboxId: mailbox.id, sentAt: new Date(), lastActivityAt: new Date() },
    });
    await prisma.recipient.update({
      where: { id: application.recipientId },
      data: { status: "CONTACTED", lastContactedAt: new Date() },
    });
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        applicationId: application.id,
        action: "EMAIL_SENT",
        details: { mailbox: mailbox.email, providerMessageId: sent.id },
      },
    });
    return NextResponse.json({ success: true, message: "Email sent successfully.", threadId: thread.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("Gmail") || message.includes("authorization") || message.includes("token")) {
      return NextResponse.json({ error: message }, { status: 502 });
    }
    return apiError(error);
  }
}
