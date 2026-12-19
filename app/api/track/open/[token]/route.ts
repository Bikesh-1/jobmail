import { NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (/^[0-9a-f-]{36}$/i.test(token)) {
    await getPrismaClient().campaignRecipient.updateMany({
      where: { trackingToken: token, openedAt: null, status: "SENT" },
      data: { openedAt: new Date() },
    }).catch(() => undefined);
  }
  const pixel = Buffer.from("R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=", "base64");
  return new NextResponse(pixel, {
    headers: {
      "Content-Type": "image/gif",
      "Content-Length": String(pixel.length),
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
