import { NextRequest, NextResponse } from "next/server";
import { requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { syncGmailInbox } from "@/lib/gmail";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const mailbox = await getPrismaClient().connectedMailbox.findFirst({
      where: { userId: user.id, provider: "GMAIL", status: "CONNECTED" },
    });
    if (!mailbox) return NextResponse.json({ error: "Connect Gmail before syncing your inbox." }, { status: 409 });
    const imported = await syncGmailInbox(mailbox);
    return NextResponse.json({ success: true, imported, syncedAt: new Date().toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not sync Gmail inbox.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
