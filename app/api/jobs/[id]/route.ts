import { NextRequest, NextResponse } from "next/server";
import { apiError, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };
const statuses = ["SAVED", "APPLIED", "ARCHIVED"] as const;

function optionalText(value: unknown, max: number) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const job = await getPrismaClient().job.findFirst({
      where: { id, userId: user.id },
      include: {
        _count: { select: { applications: true } },
        applications: {
          where: { userId: user.id },
          select: { id: true, status: true, createdAt: true, companySnapshot: true, jobTitle: true },
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });
    if (!job) return NextResponse.json({ error: "Job not found." }, { status: 404 });
    return NextResponse.json({ job });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const body = await request.json();
    const data: Record<string, unknown> = {};

    if (body.title !== undefined) {
      if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 180) {
        return NextResponse.json({ error: "Job title must be between 1 and 180 characters." }, { status: 400 });
      }
      data.title = body.title.trim();
    }
    if (body.company !== undefined) {
      if (typeof body.company !== "string" || !body.company.trim() || body.company.trim().length > 180) {
        return NextResponse.json({ error: "Company must be between 1 and 180 characters." }, { status: 400 });
      }
      data.company = body.company.trim();
    }
    if (body.status !== undefined) {
      if (!statuses.includes(body.status)) return NextResponse.json({ error: "Invalid job status." }, { status: 400 });
      data.status = body.status;
      data.appliedAt = body.status === "APPLIED" ? new Date() : null;
    }

    for (const [field, max] of [
      ["location", 180], ["jobUrl", 2048], ["employmentType", 80],
      ["salaryRange", 120], ["description", 30000], ["source", 120],
    ] as const) {
      if (body[field] !== undefined) data[field] = optionalText(body[field], max);
    }

    if (typeof data.jobUrl === "string") {
      try {
        const parsed = new URL(data.jobUrl);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("Invalid protocol");
      } catch {
        return NextResponse.json({ error: "Job URL must be a valid HTTP or HTTPS URL." }, { status: 400 });
      }
    }
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "Provide at least one field to update." }, { status: 400 });
    }

    const prisma = getPrismaClient();
    const existing = await prisma.job.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Job not found." }, { status: 404 });

    const job = await prisma.job.update({ where: { id }, data: data as never });
    return NextResponse.json({ job });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  if (!sameOriginAllowed(request)) return originError();
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const prisma = getPrismaClient();
    const existing = await prisma.job.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Job not found." }, { status: 404 });
    await prisma.job.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}
