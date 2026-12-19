import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const prisma = getPrismaClient();
    const [applications, sent, replied, interviews, offers, rejected, jobs, campaigns] = await Promise.all([
      prisma.application.count({ where: { userId: user.id } }),
      prisma.application.count({ where: { userId: user.id, status: { in: ["SENT", "REPLIED", "INTERVIEW", "OFFER", "REJECTED"] } } }),
      prisma.application.count({ where: { userId: user.id, status: { in: ["REPLIED", "INTERVIEW", "OFFER"] } } }),
      prisma.application.count({ where: { userId: user.id, status: "INTERVIEW" } }),
      prisma.application.count({ where: { userId: user.id, status: "OFFER" } }),
      prisma.application.count({ where: { userId: user.id, status: "REJECTED" } }),
      prisma.job.count({ where: { userId: user.id } }),
      prisma.campaign.count({ where: { userId: user.id } }),
    ]);
    const grouped = await prisma.application.groupBy({
      by: ["status"],
      where: { userId: user.id },
      _count: { _all: true },
    });
    const recent = await prisma.application.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { createdAt: true, status: true },
    });
    const monthBuckets = new Map<string, number>();
    for (const item of recent) {
      const key = item.createdAt.toLocaleString("en-US", { month: "short", year: "numeric" });
      monthBuckets.set(key, (monthBuckets.get(key) ?? 0) + 1);
    }
    return NextResponse.json({
      totals: {
        applications, sent, replied, interviews, offers, rejected, jobs, campaigns,
        replyRate: sent ? Math.round((replied / sent) * 100) : 0,
        interviewRate: sent ? Math.round((interviews / sent) * 100) : 0,
      },
      byStatus: grouped.map((item) => ({ status: item.status, count: item._count._all })),
      recentApplications: recent.length,
      monthlyActivity: Array.from(monthBuckets, ([month, count]) => ({ month, count })),
    });
  } catch {
    return NextResponse.json({ error: "Could not load application analytics." }, { status: 500 });
  }
}
