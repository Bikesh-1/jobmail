import { NextRequest, NextResponse } from "next/server";
import { getMailboxAccessToken, syncGmailInbox } from "@/lib/gmail";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized cron request." }, { status: 401 });
  }

  const prisma = getPrismaClient();
  const mailboxes = await prisma.connectedMailbox.findMany({
    where: {
      provider: "GMAIL",
      status: "CONNECTED",
      user: { settings: { is: { syncEnabled: true } } },
    },
    orderBy: [{ lastSyncedAt: "asc" }, { connectedAt: "asc" }],
    take: 20,
  });

  const results: Array<{ mailboxId: string; imported?: number; error?: string }> = [];
  for (const mailbox of mailboxes) {
    try {
      // Refresh credentials before syncing so expired access tokens are renewed server-side.
      await getMailboxAccessToken(mailbox);
      const imported = await syncGmailInbox(mailbox);
      await prisma.connectedMailbox.update({
        where: { id: mailbox.id },
        data: { lastSyncedAt: new Date(), status: "CONNECTED" },
      });
      results.push({ mailboxId: mailbox.id, imported });
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 300) : "Gmail sync failed.";
      await prisma.connectedMailbox.update({
        where: { id: mailbox.id },
        data: { status: "ERROR" },
      }).catch(() => undefined);
      results.push({ mailboxId: mailbox.id, error: message });
    }
  }

  return NextResponse.json({
    processed: results.length,
    synced: results.filter((item) => item.error === undefined).length,
    failed: results.filter((item) => item.error !== undefined).length,
    results,
  });
}
