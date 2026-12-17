import { NextRequest, NextResponse } from "next/server";
import { apiError, requireUser, sameOriginAllowed, originError } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

const statuses = ["SAVED", "APPLIED", "ARCHIVED"] as const;

function optionalText(value: unknown, max: number) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

export async function GET(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const params = request.nextUrl.searchParams;
    const query = params.get("q")?.trim();
    const rawStatus = params.get("status");
    const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(params.get("limit") ?? "20", 10) || 20));
    if (rawStatus && !statuses.includes(rawStatus as (typeof statuses)[number])) {
      return NextResponse.json({ error: "Invalid job status." }, { status: 400 });
    }

    const where = {
      userId: user.id,
      ...(rawStatus ? { status: rawStatus as (typeof statuses)[number] } : {}),
      ...(query ? {
        OR: [
          { title: { contains: query, mode: "insensitive" as const } },
          { company: { contains: query, mode: "insensitive" as const } },
          { location: { contains: query, mode: "insensitive" as const } },
        ],
      } : {}),
    };

    const prisma = getPrismaClient();
    const [jobs, total] = await Promise.all([
      prisma.job.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: { _count: { select: { applications: true } } },
      }),
      prisma.job.count({ where }),
    ]);

    return NextResponse.json({
      jobs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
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
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const company = typeof body.company === "string" ? body.company.trim() : "";
    if (!title || title.length > 180) {
      return NextResponse.json({ error: "Job title is required and must be under 180 characters." }, { status: 400 });
    }
    if (!company || company.length > 180) {
      return NextResponse.json({ error: "Company is required and must be under 180 characters." }, { status: 400 });
    }

    const jobUrl = optionalText(body.jobUrl, 2048);
    if (typeof jobUrl === "string") {
      try {
        const parsed = new URL(jobUrl);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("Invalid protocol");
      } catch {
        return NextResponse.json({ error: "Job URL must be a valid HTTP or HTTPS URL." }, { status: 400 });
      }
    }

    const status = body.status === undefined ? "SAVED" : body.status;
    if (!statuses.includes(status)) {
      return NextResponse.json({ error: "Invalid job status." }, { status: 400 });
    }

    const job = await getPrismaClient().job.create({
      data: {
        userId: user.id,
        title,
        company,
        location: optionalText(body.location, 180),
        jobUrl,
        employmentType: optionalText(body.employmentType, 80),
        salaryRange: optionalText(body.salaryRange, 120),
        description: optionalText(body.description, 30000),
        source: optionalText(body.source, 120),
        status,
        ...(status === "APPLIED" ? { appliedAt: new Date() } : {}),
      },
    });

    return NextResponse.json({ job }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
