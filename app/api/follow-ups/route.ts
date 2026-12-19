import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const prisma = getPrismaClient();
    const settings = await prisma.userSettings.upsert({
      where: { userId: user.id }, create: { userId: user.id }, update: {},
    });
    const cutoff = new Date(Date.now() - settings.followUpDays * 86400000);
    const applications = await prisma.application.findMany({
      where: {
        userId: user.id,
        status: "SENT",
        OR: [
          { lastActivityAt: { lte: cutoff } },
          { lastActivityAt: null, sentAt: { lte: cutoff } },
        ],
        recipient: { optedOutAt: null, status: { not: "DO_NOT_CONTACT" } },
      },
      include: {
        recipient: { select: { email: true, fullName: true, optedOutAt: true } },
        thread: { select: { id: true, providerThreadId: true, subject: true, lastMessageAt: true } },
      },
      orderBy: [{ lastActivityAt: "asc" }, { sentAt: "asc" }],
      take: 100,
    });
    return NextResponse.json({
      followUpDays: settings.followUpDays,
      applications: applications.map((item) => ({
        id: item.id,
        company: item.companySnapshot || item.recipient.email,
        role: item.jobTitle,
        email: item.recipientEmailSnapshot,
        recipientName: item.recipient.fullName,
        subject: item.subject,
        lastActivityAt: item.lastActivityAt ?? item.sentAt,
        threadId: item.thread?.id ?? null,
      })),
    });
  } catch {
    return NextResponse.json({ error: "Could not load follow-ups." }, { status: 500 });
  }
}
