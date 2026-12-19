import { NextRequest, NextResponse } from "next/server";
import { requireUser, sameOriginAllowed } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";
import { getMailboxAccessToken, sendGmailMessage } from "@/lib/gmail";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Context) {
  if (!sameOriginAllowed(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const text = body && typeof body === "object" ? (body as { text?: unknown }).text : undefined;
  if (typeof text !== "string" || !text.trim() || text.length > 12000) {
    return NextResponse.json({ error: "Reply text is required and must be under 12,000 characters." }, { status: 400 });
  }
  const { id } = await context.params;
  const prisma = getPrismaClient();
  const thread = await prisma.emailThread.findFirst({
    where: { id, mailbox: { userId: user.id, provider: "GMAIL", status: "CONNECTED" } },
    include: { mailbox: true, messages: { orderBy: { createdAt: "desc" } } },
  });
  if (!thread) return NextResponse.json({ error: "Gmail conversation not found or mailbox is disconnected." }, { status: 404 });
  const latestInbound = thread.messages.find(message => message.direction === "INBOUND");
  if (!latestInbound) return NextResponse.json({ error: "No incoming message found to reply to." }, { status: 409 });
  try {
    const accessToken = await getMailboxAccessToken(thread.mailbox);
    const result = await sendGmailMessage({
      accessToken,
      from: thread.mailbox.email,
      to: latestInbound.fromAddress,
      subject: /^re:/i.test(thread.subject ?? "") ? thread.subject! : "Re: " + (thread.subject ?? ""),
      text: text.trim(),
      threadId: thread.providerThreadId,
      inReplyTo: latestInbound.providerMessageId ? "<" + latestInbound.providerMessageId + ">" : undefined,
    });
    const sentAt = new Date();
    await prisma.emailMessage.create({ data: {
      threadId: thread.id, providerMessageId: result.id, direction: "OUTBOUND", sendStatus: "SENT",
      fromAddress: thread.mailbox.email, toAddresses: [latestInbound.fromAddress],
      subject: /^re:/i.test(thread.subject ?? "") ? thread.subject : "Re: " + (thread.subject ?? ""),
      textBody: text.trim(), sentAt, receivedAt: sentAt,
    } });
    await prisma.emailThread.update({ where: { id: thread.id }, data: { lastMessageAt: sentAt, snippet: text.trim().slice(0, 500) } });
    if (thread.applicationId) await prisma.application.updateMany({ where: { id: thread.applicationId, userId: user.id }, data: { lastActivityAt: sentAt } });
    return NextResponse.json({ success: true, messageId: result.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not send this reply.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
