import { NextRequest, NextResponse } from "next/server";
import { apiError, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const templates = await getPrismaClient().emailTemplate.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" } });
    return NextResponse.json({ templates });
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
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const content = typeof body.body === "string" ? body.body.trim() : "";
    if (!name || !subject || !content) return NextResponse.json({ error: "Template name, subject and body are required." }, { status: 400 });
    const prisma = getPrismaClient();
    const template = await prisma.emailTemplate.create({
      data: {
        userId: user.id,
        name: name.slice(0, 100),
        subject: subject.slice(0, 250),
        body: content.slice(0, 30000),
        signature: typeof body.signature === "string" ? body.signature.slice(0, 4000) : null,
        isDefault: body.isDefault === true,
      },
    });
    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
