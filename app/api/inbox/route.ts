import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim();
    const threads = await getPrismaClient().emailThread.findMany({
      where: {
        mailbox: { userId: user.id },
        ...(q ? {
          OR: [
            { subject: { contains: q, mode: "insensitive" } },
            { snippet: { contains: q, mode: "insensitive" } },
            { messages: { some: { fromAddress: { contains: q, mode: "insensitive" } } } },
          ],
        } : {}),
      },
      include: {
        application: { select: { id: true, companySnapshot: true, jobTitle: true, recipientEmailSnapshot: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { lastMessageAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ threads });
  } catch {
    return NextResponse.json({ error: "Could not load your inbox." }, { status: 500 });
  }
}
