import { NextRequest, NextResponse } from "next/server";
import { requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    await getPrismaClient().connectedMailbox.deleteMany({ where: { userId: user.id, provider: "GMAIL" } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Could not disconnect Gmail." }, { status: 500 });
  }
}
