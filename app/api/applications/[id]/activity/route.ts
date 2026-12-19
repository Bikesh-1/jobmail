import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const prisma = getPrismaClient();

  const application = await prisma.application.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      companySnapshot: true,
      jobTitle: true,
      recipient: { select: { fullName: true, email: true, company: true, roleTitle: true, status: true, lastContactedAt: true } },
      auditLogs: { orderBy: { createdAt: "desc" }, take: 100 },
      thread: {
        select: {
          messages: {
            orderBy: { createdAt: "desc" },
            take: 100,
            select: { id: true, direction: true, subject: true, fromAddress: true, toAddresses: true, sentAt: true, receivedAt: true, createdAt: true },
          },
        },
      },
    },
  });
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });

  const auditEvents = application.auditLogs.map((item) => ({
    id: item.id, kind: "activity", action: item.action, details: item.details, at: item.createdAt,
  }));
  const messages = (application.thread?.messages ?? []).map((item) => ({
    id: item.id, kind: "email", action: item.direction === "INBOUND" ? "Recruiter replied" : "Email sent",
    details: { subject: item.subject, from: item.fromAddress, to: item.toAddresses }, at: item.receivedAt ?? item.sentAt ?? item.createdAt,
  }));
  const events = [...auditEvents, ...messages].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  return NextResponse.json({ application: { id: application.id, company: application.companySnapshot, role: application.jobTitle, recruiter: application.recipient }, events });
}
