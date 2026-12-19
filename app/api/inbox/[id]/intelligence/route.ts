import { NextRequest, NextResponse } from "next/server";
import { requireUser, sameOriginAllowed } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";
import { generateEmailContent } from "@/lib/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Context) {
  if (!sameOriginAllowed(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const prisma = getPrismaClient();
  const thread = await prisma.emailThread.findFirst({
    where: { id, mailbox: { userId: user.id } },
    include: { messages: { orderBy: { createdAt: "asc" } }, application: { select: { companySnapshot: true, jobTitle: true } } },
  });
  if (!thread) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  const latestInbound = [...thread.messages].reverse().find(message => message.direction === "INBOUND");
  if (!latestInbound) return NextResponse.json({ error: "This conversation has no incoming recruiter message to analyze." }, { status: 409 });
  const conversation = thread.messages.map(message =>
    (message.direction === "INBOUND" ? "Recruiter" : "Candidate") + ":\n" + (message.textBody || "[No plain-text content]")
  ).join("\n\n").slice(-12000);
  try {
    const result = await generateEmailContent({
      action: "analyze",
      company: thread.application?.companySnapshot ?? undefined,
      jobTitle: thread.application?.jobTitle ?? undefined,
      context: conversation,
      instructions: "Subject: " + (thread.subject ?? "(no subject)"),
    });
    const raw = result.text.replace(/^```json\s*/i, "").replace(/\s*```$/, "").trim();
    const parsed = JSON.parse(raw) as { category?: string; priority?: string; summary?: string; suggestedReply?: string };
    const categories = ["INTERVIEW", "ASSESSMENT", "POSITIVE", "REJECTION", "REFERRAL", "OTHER"];
    const priorities = ["HIGH", "NORMAL", "LOW"];
    const data = {
      category: categories.includes(parsed.category ?? "") ? parsed.category! : "OTHER",
      priority: priorities.includes(parsed.priority ?? "") ? parsed.priority! : "NORMAL",
      summary: String(parsed.summary ?? "").slice(0, 3000),
      suggestedReply: String(parsed.suggestedReply ?? "").slice(0, 8000),
    };
    await prisma.emailThread.update({ where: { id }, data: {
      aiCategory: data.category, aiPriority: data.priority, aiSummary: data.summary, aiAnalyzedAt: new Date(),
    } });
    if (thread.applicationId) {
      const application = await prisma.application.findFirst({
        where: { id: thread.applicationId, userId: user.id },
        select: { recipientId: true },
      });
      const status = data.category === "INTERVIEW" ? "INTERVIEW"
        : data.category === "REJECTION" ? "REJECTED" : "REPLIED";
      await prisma.application.updateMany({
        where: { id: thread.applicationId, userId: user.id },
        data: { status, lastActivityAt: new Date() },
      });
      if (application) {
        await prisma.recipient.updateMany({
          where: { id: application.recipientId, userId: user.id },
          data: { status: "REPLIED" },
        });
      }
    }
    return NextResponse.json({ intelligence: data, analyzedAt: new Date().toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not analyze this conversation.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
