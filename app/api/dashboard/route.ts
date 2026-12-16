import { NextResponse } from "next/server";
import { apiError, requireUser } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const prisma = getPrismaClient();
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [applicationsTracked, emailsSent, repliesReceived, awaitingReply, sentThisWeek, repliesThisWeek, recentApplications, recentThreads, mailbox] =
      await Promise.all([
        prisma.application.count({ where: { userId: user.id } }),
        prisma.emailMessage.count({ where: { direction: "OUTBOUND", sendStatus: "SENT", thread: { mailbox: { userId: user.id } } } }),
        prisma.emailMessage.count({ where: { direction: "INBOUND", thread: { mailbox: { userId: user.id } } } }),
        prisma.application.count({ where: { userId: user.id, status: "SENT" } }),
        prisma.emailMessage.count({ where: { direction: "OUTBOUND", sendStatus: "SENT", createdAt: { gte: weekAgo }, thread: { mailbox: { userId: user.id } } } }),
        prisma.emailMessage.count({ where: { direction: "INBOUND", createdAt: { gte: weekAgo }, thread: { mailbox: { userId: user.id } } } }),
        prisma.application.findMany({
          where: { userId: user.id },
          orderBy: { updatedAt: "desc" },
          take: 5,
          include: { recipient: { select: { email: true, company: true } } },
        }),
        prisma.emailThread.findMany({
          where: { mailbox: { userId: user.id } },
          orderBy: { lastMessageAt: "desc" },
          take: 4,
          include: {
            application: { select: { companySnapshot: true, recipient: { select: { email: true, company: true } } } },
            messages: { orderBy: { createdAt: "desc" }, take: 1 },
          },
        }),
        prisma.connectedMailbox.findFirst({
          where: { userId: user.id, status: "CONNECTED" },
          select: { id: true, email: true, provider: true, status: true, lastSyncedAt: true },
        }),
      ]);

    return NextResponse.json({
      stats: { applicationsTracked, emailsSent, repliesReceived, awaitingReply, sentThisWeek, repliesThisWeek },
      recentApplications,
      recentThreads,
      mailbox,
    });
  } catch (error) {
    return apiError(error);
  }
}
