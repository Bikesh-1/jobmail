import { NextResponse } from "next/server";
import { generateEmailContent, type EmailAiAction } from "@/lib/ai";
import { requireUser, sameOriginAllowed } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const actions = new Set<EmailAiAction>([
  "compose", "subject", "rewrite", "follow_up", "reply", "shorten", "grammar", "score", "analyze", "match",
]);

const limits: Record<string, number> = {
  recipientName: 120,
  company: 160,
  jobTitle: 160,
  jobDescription: 12_000,
  resumeText: 12_000,
  context: 8_000,
  draft: 8_000,
  instructions: 1_000,
};

function validTextFields(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  for (const [key, max] of Object.entries(limits)) {
    const field = record[key];
    if (field !== undefined && (typeof field !== "string" || field.length > max)) return false;
  }
  return true;
}

export async function POST(request: Request) {
  if (!sameOriginAllowed(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to use JobMail AI." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!validTextFields(body)) {
    return NextResponse.json({ error: "One or more fields are invalid or too long." }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  if (typeof input.action !== "string" || !actions.has(input.action as EmailAiAction)) {
    return NextResponse.json({ error: "Choose a supported email action." }, { status: 400 });
  }
  if (input.tone !== undefined && !["professional", "friendly", "formal", "confident", "concise"].includes(String(input.tone))) {
    return NextResponse.json({ error: "Choose a supported writing tone." }, { status: 400 });
  }

  try {
    const result = await generateEmailContent(input as never);
    return NextResponse.json({ result: result.text, provider: result.provider });
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI generation failed.";
    const status = message.includes("not configured") || message.includes("missing.") ? 503 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
