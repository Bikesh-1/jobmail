import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: Context) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await context.params;
    const prisma = getPrismaClient();
    const thread = await prisma.emailThread.findFirst({
      where: { id, mailbox: { userId: user.id } },
      include: {
        application: {
          select: {
            id: true,
            companySnapshot: true,
            jobTitle: true,
            recipientEmailSnapshot: true,
          },
        },
        messages: {
          orderBy: { createdAt: "asc" },
          include: { attachments: true },
        },
      },
    });
    if (!thread) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

    if (thread.unreadCount > 0) {
      await prisma.emailThread.update({
        where: { id: thread.id },
        data: { unreadCount: 0 },
      });
    }
    return NextResponse.json({ thread: { ...thread, unreadCount: 0 } });
  } catch {
    return NextResponse.json({ error: "Could not load this conversation." }, { status: 500 });
  }
}
