import { NextRequest, NextResponse } from "next/server";
import { apiError, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const settings = await getPrismaClient().userSettings.upsert({
      where: { userId: user.id },
      create: { userId: user.id },
      update: {},
    });
    return NextResponse.json({ settings });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    if (body.followUpDays !== undefined && (!Number.isInteger(body.followUpDays) || body.followUpDays < 1 || body.followUpDays > 30)) {
      return NextResponse.json({ error: "Follow-up interval must be between 1 and 30 days." }, { status: 400 });
    }
    if (body.dailySendLimit !== undefined && (!Number.isInteger(body.dailySendLimit) || body.dailySendLimit < 1 || body.dailySendLimit > 50)) {
      return NextResponse.json({ error: "Daily send limit must be between 1 and 50." }, { status: 400 });
    }
    const data = {
      ...(typeof body.followUpDays === "number" ? { followUpDays: body.followUpDays } : {}),
      ...(typeof body.dailySendLimit === "number" ? { dailySendLimit: body.dailySendLimit } : {}),
      ...(typeof body.reviewBeforeSend === "boolean" ? { reviewBeforeSend: body.reviewBeforeSend } : {}),
      ...(typeof body.syncEnabled === "boolean" ? { syncEnabled: body.syncEnabled } : {}),
    };
    const settings = await getPrismaClient().userSettings.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...data },
      update: data,
    });
    return NextResponse.json({ settings });
  } catch (error) {
    return apiError(error);
  }
}
