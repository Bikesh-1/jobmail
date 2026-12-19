import { NextRequest, NextResponse } from "next/server";
import { apiError, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getMailboxAccessToken, sendGmailMessage } from "@/lib/gmail";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const prisma = getPrismaClient();
  try {
    const body = await request.json() as { text?: unknown };
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text || text.length > 12000) {
      return NextResponse.json({ error: "Write a follow-up message (maximum 12,000 characters)." }, { status: 400 });
    }
    const application = await prisma.application.findFirst({
      where: { id, userId: user.id },
      include: { recipient: true, thread: true },
    });
    if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    if (application.status !== "SENT" || !application.sentAt) {
      return NextResponse.json({ error: "Follow-ups are only available for sent applications awaiting a response." }, { status: 409 });
    }
    if (application.recipient.optedOutAt || application.recipient.status === "DO_NOT_CONTACT") {
      return NextResponse.json({ error: "This recruiter cannot be contacted." }, { status: 409 });
    }
    if (!application.thread) {
      return NextResponse.json({ error: "No Gmail conversation is linked to this application. Sync Gmail or open the original email first." }, { status: 409 });
    }
    const [mailbox, settings] = await Promise.all([
      prisma.connectedMailbox.findFirst({
        where: { id: application.mailboxId ?? application.thread.mailboxId, userId: user.id, provider: "GMAIL", status: "CONNECTED" },
      }),
      prisma.userSettings.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} }),
    ]);
    if (!mailbox) return NextResponse.json({ error: "Connect the Gmail mailbox used for this application." }, { status: 409 });
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const sentToday = await prisma.emailMessage.count({
      where: { direction: "OUTBOUND", sendStatus: "SENT", createdAt: { gte: dayStart }, thread: { mailboxId: mailbox.id } },
    });
    if (sentToday >= settings.dailySendLimit) {
      return NextResponse.json({ error: "Daily email limit reached. Try again tomorrow or adjust Settings." }, { status: 429 });
    }
    const claimed = await prisma.application.updateMany({
      where: { id, userId: user.id, status: "SENT", lastActivityAt: application.lastActivityAt },
      data: { lastActivityAt: new Date() },
    });
    if (claimed.count !== 1) return NextResponse.json({ error: "This application changed. Refresh before sending." }, { status: 409 });
    try {
      const accessToken = await getMailboxAccessToken(mailbox);
      const sent = await sendGmailMessage({
        accessToken, from: mailbox.email, to: application.recipientEmailSnapshot,
        subject: /^re:/i.test(application.subject) ? application.subject : "Re: " + application.subject,
        text, threadId: application.thread.providerThreadId,
      });
      const sentAt = new Date();
      await prisma.emailMessage.create({
        data: {
          threadId: application.thread.id, providerMessageId: sent.id,
          direction: "OUTBOUND", sendStatus: "SENT", fromAddress: mailbox.email,
          toAddresses: [application.recipientEmailSnapshot], subject: application.subject,
          textBody: text, sentAt,
        },
      });
      await prisma.emailThread.update({
        where: { id: application.thread.id },
        data: { lastMessageAt: sentAt, snippet: text.slice(0, 400), providerThreadId: sent.threadId },
      });
      await prisma.application.update({
        where: { id },
        data: { lastActivityAt: sentAt },
      });
      await prisma.auditLog.create({
        data: { userId: user.id, applicationId: id, action: "FOLLOW_UP_EMAIL_SENT", details: { providerMessageId: sent.id } },
      });
      return NextResponse.json({ success: true, message: "Follow-up sent." });
    } catch (error) {
      await prisma.application.updateMany({
        where: { id, userId: user.id, lastActivityAt: { gte: new Date(Date.now() - 60000) } },
        data: { lastActivityAt: application.lastActivityAt },
      }).catch(() => undefined);
      throw error;
    }
  } catch (error) {
    return apiError(error);
  }
}
