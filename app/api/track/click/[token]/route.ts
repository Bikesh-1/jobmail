import { NextRequest, NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const rawUrl = request.nextUrl.searchParams.get("url");
  let destination: URL;
  try {
    destination = new URL(rawUrl ?? "");
    if (!["http:", "https:"].includes(destination.protocol)) throw new Error("Unsupported URL protocol.");
  } catch {
    return NextResponse.json({ error: "Invalid tracking destination." }, { status: 400 });
  }
  if (/^[0-9a-f-]{36}$/i.test(token)) {
    await getPrismaClient().campaignRecipient.updateMany({
      where: { trackingToken: token, clickedAt: null, status: "SENT" },
      data: { clickedAt: new Date() },
    }).catch(() => undefined);
  }
  return NextResponse.redirect(destination, 302);
}
