import { NextRequest, NextResponse } from "next/server";
import { apiError, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getMailboxAccessToken, sendGmailMessage } from "@/lib/gmail";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const prisma = getPrismaClient();
  let applicationId = "";
  let gmailAccepted = false;

  try {
    const body = await request.json();
    applicationId = typeof body.applicationId === "string" ? body.applicationId : "";
    if (!applicationId) return NextResponse.json({ error: "Application draft is required." }, { status: 400 });

    const [application, mailbox, settings] = await Promise.all([
      prisma.application.findFirst({
        where: { id: applicationId, userId: user.id },
        include: {
          recipient: true,
          resume: { select: { id: true, fileName: true, mimeType: true, fileData: true } },
        },
      }),
      prisma.connectedMailbox.findFirst({
        where: { userId: user.id, provider: "GMAIL", status: "CONNECTED" },
      }),
      prisma.userSettings.upsert({
        where: { userId: user.id },
        create: { userId: user.id },
        update: {},
      }),
    ]);

    if (!application) return NextResponse.json({ error: "Application draft not found." }, { status: 404 });
    const draftBody = application.draftBody ?? "";
    if (application.status !== "DRAFT" && application.status !== "READY") {
      return NextResponse.json({ error: "Only saved drafts can be sent. This application may already be sending or sent." }, { status: 409 });
    }
    if (application.recipient.optedOutAt || application.recipient.status === "DO_NOT_CONTACT") {
      return NextResponse.json({ error: "This recruiter has opted out and cannot be contacted." }, { status: 409 });
    }
    if (!mailbox) return NextResponse.json({ error: "Connect a Gmail mailbox in Settings before sending." }, { status: 409 });
    if (!draftBody.trim() || !application.subject.trim()) {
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

    // Claim the draft atomically so two browser clicks cannot send it twice.
    const claimed = await prisma.application.updateMany({
      where: { id: application.id, userId: user.id, status: { in: ["DRAFT", "READY"] } },
      data: { status: "SENDING", lastActivityAt: new Date() },
    });
    if (claimed.count !== 1) {
      return NextResponse.json({ error: "This application is already being sent or has been processed." }, { status: 409 });
    }

    try {
      const accessToken = await getMailboxAccessToken(mailbox);
      const sent = await sendGmailMessage({
        accessToken,
        from: mailbox.email,
        to: application.recipientEmailSnapshot,
        subject: application.subject,
        text: draftBody,
        attachment: application.resume?.fileData
          ? {
              fileName: application.resume.fileName,
              mimeType: application.resume.mimeType,
              data: new Uint8Array(application.resume.fileData),
            }
          : null,
      });
      gmailAccepted = true;
      const sentAt = new Date();

      const thread = await prisma.emailThread.upsert({
        where: {
          mailboxId_providerThreadId: {
            mailboxId: mailbox.id,
            providerThreadId: sent.threadId,
          },
        },
        create: {
          mailboxId: mailbox.id,
          applicationId: application.id,
          providerThreadId: sent.threadId,
          subject: application.subject,
          snippet: draftBody.slice(0, 400),
          lastMessageAt: sentAt,
        },
        update: {
          applicationId: application.id,
          subject: application.subject,
          snippet: draftBody.slice(0, 400),
          lastMessageAt: sentAt,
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
          textBody: draftBody,
          sentAt,
        },
      });

      await prisma.application.update({
        where: { id: application.id },
        data: { status: "SENT", mailboxId: mailbox.id, sentAt, lastActivityAt: sentAt },
      });
      await prisma.recipient.update({
        where: { id: application.recipientId },
        data: { status: "CONTACTED", lastContactedAt: sentAt },
      });
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          applicationId: application.id,
          action: "EMAIL_SENT",
          details: { mailbox: mailbox.email, providerMessageId: sent.id },
        },
      });
      return NextResponse.json({
        success: true,
        message: "Email sent successfully.",
        threadId: thread.id,
      });
    } catch (error) {
      // If Gmail accepted the message, never make the draft sendable again:
      // that could create a duplicate email after a database interruption.
      await prisma.application.updateMany({
        where: { id: application.id, userId: user.id, status: "SENDING" },
        data: gmailAccepted
          ? { status: "SENT", mailboxId: mailbox.id, sentAt: new Date() }
          : { status: "DRAFT" },
      }).catch(() => undefined);
      throw error;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (
      message.toLowerCase().includes("gmail") ||
      message.toLowerCase().includes("authorization") ||
      message.toLowerCase().includes("token")
    ) {
      return NextResponse.json({ error: message }, { status: 502 });
    }
    return apiError(error);
  }
}
