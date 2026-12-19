import { NextRequest, NextResponse } from "next/server";
import { apiError, cleanEmail, isEmail, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ImportRow = { email: string; fullName?: string; company?: string; roleTitle?: string };

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const campaigns = await getPrismaClient().campaign.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { recipients: { select: { status: true, openedAt: true, clickedAt: true } } },
    });
    return NextResponse.json({ campaigns: campaigns.map(({ recipients, ...campaign }) => ({
      ...campaign,
      total: recipients.length,
      sent: recipients.filter((item) => item.status === "SENT").length,
      failed: recipients.filter((item) => item.status === "FAILED").length,
      pending: recipients.filter((item) => item.status === "PENDING" || item.status === "SENDING").length,
      opened: recipients.filter((item) => item.openedAt !== null).length,
      clicked: recipients.filter((item) => item.clickedAt !== null).length,
    })) });
  } catch (error) { return apiError(error); }
}

export async function POST(request: NextRequest) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    const subject = typeof body.subject === "string" ? body.subject.trim().slice(0, 200) : "";
    const emailBody = typeof body.body === "string" ? body.body.trim().slice(0, 12000) : "";
    const rows = body.recipients as ImportRow[];
    const trackingEnabled = body.trackingEnabled === true;
    const appUrl = process.env.APP_URL?.replace(/\/$/, "");
    const scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : null;

    if (!name || !subject || !emailBody) return NextResponse.json({ error: "Campaign name, subject and email body are required." }, { status: 400 });
    if (trackingEnabled && !appUrl) return NextResponse.json({ error: "Set APP_URL to your public JobMail URL before enabling tracking." }, { status: 400 });
    if (trackingEnabled) {
      try {
        const parsedAppUrl = new URL(appUrl ?? "");
        if (!["http:", "https:"].includes(parsedAppUrl.protocol) || parsedAppUrl.username || parsedAppUrl.password) throw new Error("Invalid public URL.");
      } catch {
        return NextResponse.json({ error: "APP_URL must be a valid public HTTP(S) URL." }, { status: 400 });
      }
    }
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > 100) return NextResponse.json({ error: "Import between 1 and 100 recipients per campaign." }, { status: 400 });
    if (scheduledAt && (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() < Date.now() + 60_000)) {
      return NextResponse.json({ error: "Choose a schedule at least one minute in the future." }, { status: 400 });
    }

    const normalized = new Map<string, ImportRow>();
    for (const row of rows) {
      if (!row || typeof row.email !== "string") continue;
      const email = cleanEmail(row.email);
      if (!isEmail(email)) continue;
      normalized.set(email, {
        email,
        fullName: typeof row.fullName === "string" ? row.fullName.trim().slice(0, 120) : undefined,
        company: typeof row.company === "string" ? row.company.trim().slice(0, 160) : undefined,
        roleTitle: typeof row.roleTitle === "string" ? row.roleTitle.trim().slice(0, 160) : undefined,
      });
    }
    if (!normalized.size) return NextResponse.json({ error: "No valid email addresses were found in the import." }, { status: 400 });

    const prisma = getPrismaClient();
    const campaign = await prisma.$transaction(async (tx) => {
      const created = await tx.campaign.create({
        data: { userId: user.id, name, subject, body: emailBody, status: scheduledAt ? "SCHEDULED" : "DRAFT", scheduledAt, trackingEnabled, trackingBaseUrl: trackingEnabled ? appUrl : null },
      });
      for (const row of normalized.values()) {
        const recipient = await tx.recipient.upsert({
          where: { userId_email: { userId: user.id, email: row.email } },
          create: { userId: user.id, email: row.email, fullName: row.fullName, company: row.company, roleTitle: row.roleTitle },
          update: {
            ...(row.fullName ? { fullName: row.fullName } : {}),
            ...(row.company ? { company: row.company } : {}),
            ...(row.roleTitle ? { roleTitle: row.roleTitle } : {}),
          },
        });
        if (recipient.optedOutAt || recipient.status === "DO_NOT_CONTACT") continue;
        await tx.campaignRecipient.create({ data: { campaignId: created.id, recipientId: recipient.id, trackingToken: trackingEnabled ? crypto.randomUUID() : null } });
      }
      return tx.campaign.findUnique({
        where: { id: created.id },
        include: { recipients: { select: { id: true } } },
      });
    });
    if (!campaign || campaign.recipients.length === 0) {
      if (campaign) await prisma.campaign.delete({ where: { id: campaign.id } });
      return NextResponse.json({ error: "No eligible recipients. Opted-out contacts were excluded." }, { status: 400 });
    }
    return NextResponse.json({ campaign: { id: campaign.id, name: campaign.name, status: campaign.status, recipientCount: campaign.recipients.length } }, { status: 201 });
  } catch (error) { return apiError(error); }
}

export async function PATCH(request: NextRequest) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    if (typeof body.id !== "string" || !["PAUSED", "SCHEDULED"].includes(body.status)) {
      return NextResponse.json({ error: "Choose a campaign and a supported pause/resume action." }, { status: 400 });
    }
    const prisma = getPrismaClient();
    const campaign = await prisma.campaign.findFirst({ where: { id: body.id, userId: user.id } });
    if (!campaign) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
    if (body.status === "PAUSED" && campaign.status !== "SCHEDULED" && campaign.status !== "SENDING") {
      return NextResponse.json({ error: "Only scheduled or active campaigns can be paused." }, { status: 409 });
    }
    if (body.status === "SCHEDULED" && campaign.status !== "PAUSED") {
      return NextResponse.json({ error: "Only paused campaigns can be resumed." }, { status: 409 });
    }
    const updated = await prisma.campaign.update({ where: { id: campaign.id }, data: { status: body.status } });
    return NextResponse.json({ campaign: updated });
  } catch (error) { return apiError(error); }
}
