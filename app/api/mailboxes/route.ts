import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const mailboxes = await getPrismaClient().connectedMailbox.findMany({
      where: { userId: user.id },
      select: { id: true, provider: true, email: true, displayName: true, status: true, connectedAt: true, lastSyncedAt: true },
      orderBy: { connectedAt: "desc" },
    });
    return NextResponse.json({ mailboxes });
  } catch {
    return NextResponse.json({ error: "Could not load connected mailboxes." }, { status: 500 });
  }
}
