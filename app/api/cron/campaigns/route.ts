import { NextRequest, NextResponse } from "next/server";
import { getMailboxAccessToken, sendGmailMessage } from "@/lib/gmail";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"' : "&quot;" })[char] ?? char);
}

function buildTrackedHtml(body: string, baseUrl: string, token: string) {
  const linked = body.split(/(https?:\/\/[^\s<>"']+)/gi).map((part) => {
    if (!/^https?:\/\//i.test(part)) return escapeHtml(part);
    const match = part.match(/^(.+?)([),.!?;:]*)$/);
    const destination = match?.[1] ?? part;
    const suffix = match?.[2] ?? "";
    const tracked = new URL(`/api/track/click/${encodeURIComponent(token)}`, baseUrl);
    tracked.searchParams.set("url", destination);
    return `<a href="${escapeHtml(tracked.toString())}">${escapeHtml(destination)}</a>${escapeHtml(suffix)}`;
  }).join("").replace(/\r?\n/g, "<br>");
  const pixel = new URL(`/api/track/open/${encodeURIComponent(token)}`, baseUrl).toString();
  return `<div style="font-family:Arial,sans-serif;line-height:1.6">${linked}</div><img src="${escapeHtml(pixel)}" width="1" height="1" alt="" style="display:none;width:1px;height:1px;border:0" />`;
}

export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized cron request." }, { status: 401 });
  }

  const prisma = getPrismaClient();
  const due = await prisma.campaign.findMany({
    where: { status: "SCHEDULED", scheduledAt: { lte: new Date() } },
    orderBy: { scheduledAt: "asc" },
    take: 10,
    select: { id: true, userId: true, subject: true, body: true, trackingEnabled: true, trackingBaseUrl: true },
  });
  let campaignsStarted = 0;
  let sent = 0;
  let failed = 0;

  for (const campaign of due) {
    const claimed = await prisma.campaign.updateMany({
      where: { id: campaign.id, status: "SCHEDULED" },
      data: { status: "SENDING", startedAt: new Date() },
    });
    if (!claimed.count) continue;
    campaignsStarted += 1;

    const [mailbox, settings] = await Promise.all([
      prisma.connectedMailbox.findFirst({ where: { userId: campaign.userId, provider: "GMAIL", status: "CONNECTED" } }),
      prisma.userSettings.upsert({ where: { userId: campaign.userId }, create: { userId: campaign.userId }, update: {} }),
    ]);
    if (!mailbox) {
      await prisma.campaign.update({ where: { id: campaign.id }, data: { status: "FAILED" } });
      await prisma.campaignRecipient.updateMany({ where: { campaignId: campaign.id, status: "PENDING" }, data: { status: "FAILED", error: "No connected Gmail mailbox." } });
      failed += 1;
      continue;
    }

    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const sentToday = await prisma.emailMessage.count({
      where: { direction: "OUTBOUND", sendStatus: "SENT", createdAt: { gte: dayStart }, thread: { mailboxId: mailbox.id } },
    });
    let remaining = Math.max(0, settings.dailySendLimit - sentToday);
    if (!remaining) {
      await prisma.campaign.update({ where: { id: campaign.id }, data: { status: "SCHEDULED", startedAt: null, scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } });
      continue;
    }

    const queue = await prisma.campaignRecipient.findMany({
      where: { campaignId: campaign.id, status: "PENDING" },
      include: { recipient: true },
      take: Math.min(remaining, 25),
      orderBy: { createdAt: "asc" },
    });

    for (const item of queue) {
      const currentCampaign = await prisma.campaign.findUnique({ where: { id: campaign.id }, select: { status: true } });
      if (currentCampaign?.status !== "SENDING") break;
      if (item.recipient.optedOutAt || item.recipient.status === "DO_NOT_CONTACT") {
        await prisma.campaignRecipient.update({ where: { id: item.id }, data: { status: "SKIPPED", error: "Recipient opted out." } });
        continue;
      }
      const claim = await prisma.campaignRecipient.updateMany({
        where: { id: item.id, status: "PENDING" },
        data: { status: "SENDING", error: null },
      });
      if (!claim.count) continue;
      try {
        const accessToken = await getMailboxAccessToken(mailbox);
        const body = campaign.body
          .replaceAll("{{name}}", item.recipient.fullName ?? "")
          .replaceAll("{{company}}", item.recipient.company ?? "")
          .replaceAll("{{role}}", item.recipient.roleTitle ?? "");
        const trackedHtml = campaign.trackingEnabled && campaign.trackingBaseUrl && item.trackingToken
          ? buildTrackedHtml(body, campaign.trackingBaseUrl, item.trackingToken)
          : undefined;
        const sentMessage = await sendGmailMessage({
          accessToken, from: mailbox.email, to: item.recipient.email,
          subject: campaign.subject.replaceAll("{{company}}", item.recipient.company ?? ""),
          text: body,
          ...(trackedHtml ? { html: trackedHtml } : {}),
        });
        const sentAt = new Date();
        const thread = await prisma.emailThread.upsert({
          where: { mailboxId_providerThreadId: { mailboxId: mailbox.id, providerThreadId: sentMessage.threadId } },
          create: { mailboxId: mailbox.id, providerThreadId: sentMessage.threadId, subject: campaign.subject, snippet: body.slice(0, 400), lastMessageAt: sentAt },
          update: { subject: campaign.subject, snippet: body.slice(0, 400), lastMessageAt: sentAt },
        });
        await prisma.emailMessage.create({
          data: { threadId: thread.id, providerMessageId: sentMessage.id, direction: "OUTBOUND", sendStatus: "SENT", fromAddress: mailbox.email, toAddresses: [item.recipient.email], subject: campaign.subject, textBody: body, sentAt },
        });
        await prisma.campaignRecipient.update({ where: { id: item.id }, data: { status: "SENT", sentAt } });
        await prisma.recipient.update({ where: { id: item.recipientId }, data: { status: "CONTACTED", lastContactedAt: sentAt } });
        await prisma.auditLog.create({ data: { userId: campaign.userId, action: "CAMPAIGN_EMAIL_SENT", details: { campaignId: campaign.id, recipientId: item.recipientId, providerMessageId: sentMessage.id } } });
        sent += 1;
        remaining -= 1;
      } catch (error) {
        const message = error instanceof Error ? error.message.slice(0, 500) : "Email send failed.";
        await prisma.campaignRecipient.update({ where: { id: item.id }, data: { status: "FAILED", error: message } });
        failed += 1;
      }
    }

    const counts = await prisma.campaignRecipient.groupBy({
      by: ["status"], where: { campaignId: campaign.id }, _count: { _all: true },
    });
    const pending = counts.some((count) => count.status === "PENDING" || count.status === "SENDING");
    await prisma.campaign.updateMany({
      where: { id: campaign.id, status: "SENDING" },
      data: pending ? { status: "SCHEDULED", scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } : { status: "COMPLETED", completedAt: new Date() },
    });
  }
  return NextResponse.json({ campaignsStarted, sent, failed });
}
