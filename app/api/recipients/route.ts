import { NextRequest, NextResponse } from "next/server";
import { apiError, cleanEmail, isEmail, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim();
    const recipients = await getPrismaClient().recipient.findMany({
      where: { userId: user.id, ...(q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { company: { contains: q, mode: "insensitive" } }, { fullName: { contains: q, mode: "insensitive" } }] } : {}) },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ recipients });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? cleanEmail(body.email) : "";
    if (!isEmail(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    const recipient = await getPrismaClient().recipient.upsert({
      where: { userId_email: { userId: user.id, email } },
      create: {
        userId: user.id,
        email,
        fullName: typeof body.fullName === "string" ? body.fullName.slice(0, 120) : null,
        company: typeof body.company === "string" ? body.company.slice(0, 160) : null,
        roleTitle: typeof body.roleTitle === "string" ? body.roleTitle.slice(0, 160) : null,
        notes: typeof body.notes === "string" ? body.notes.slice(0, 4000) : null,
      },
      update: {
        ...(typeof body.fullName === "string" ? { fullName: body.fullName.slice(0, 120) } : {}),
        ...(typeof body.company === "string" ? { company: body.company.slice(0, 160) } : {}),
        ...(typeof body.roleTitle === "string" ? { roleTitle: body.roleTitle.slice(0, 160) } : {}),
        ...(typeof body.notes === "string" ? { notes: body.notes.slice(0, 4000) } : {}),
      },
    });
    return NextResponse.json({ recipient }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
