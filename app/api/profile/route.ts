import { NextRequest, NextResponse } from "next/server";
import { apiError, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ profile: user });
}

export async function PATCH(request: NextRequest) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 100) {
      return NextResponse.json({ error: "Name must contain between 2 and 100 characters." }, { status: 400 });
    }
    const profile = await getPrismaClient().user.update({
      where: { id: user.id },
      data: { name: body.name.trim() },
      select: { id: true, name: true, email: true, createdAt: true },
    });
    return NextResponse.json({ profile });
  } catch (error) {
    return apiError(error);
  }
}
