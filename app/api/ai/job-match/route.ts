import { NextResponse } from "next/server";
import { generateEmailContent } from "@/lib/ai";
import { requireUser, sameOriginAllowed } from "@/lib/api";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginAllowed(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { jobId?: unknown; resumeId?: unknown; resumeSummary?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  if (typeof body.jobId !== "string") return NextResponse.json({ error: "Choose a saved job first." }, { status: 400 });
  if (typeof body.resumeSummary !== "string" || body.resumeSummary.trim().length < 40 || body.resumeSummary.length > 12000) {
    return NextResponse.json({ error: "Add a resume summary between 40 and 12,000 characters. Resume files are not sent to AI automatically." }, { status: 400 });
  }

  const prisma = getPrismaClient();
  const job = await prisma.job.findFirst({ where: { id: body.jobId, userId: user.id } });
  if (!job) return NextResponse.json({ error: "Saved job not found." }, { status: 404 });
  if (typeof body.resumeId === "string") {
    const resume = await prisma.resume.findFirst({ where: { id: body.resumeId, userId: user.id }, select: { id: true } });
    if (!resume) return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  }
  if (!job.description) return NextResponse.json({ error: "Add the job description to this saved job before generating match insights." }, { status: 409 });

  try {
    const result = await generateEmailContent({
      action: "match",
      company: job.company,
      jobTitle: job.title,
      jobDescription: job.description.slice(0, 12000),
      resumeText: body.resumeSummary.trim(),
      instructions: "Return a structured match assessment with an overall match score from 0 to 100, strongest evidence-backed matches, missing or unclear requirements, potential gaps, and practical next steps. Clearly distinguish evidence from assumptions. Do not invent candidate skills or experience. Use concise headings and bullets.",
    });
    await prisma.auditLog.create({
      data: { userId: user.id, action: "AI_JOB_MATCH_GENERATED", details: { jobId: job.id, resumeId: typeof body.resumeId === "string" ? body.resumeId : null } },
    });
    return NextResponse.json({ insights: result.text, provider: result.provider });
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI match analysis failed.";
    return NextResponse.json({ error: message }, { status: message.includes("not configured") ? 503 : 502 });
  }
}
