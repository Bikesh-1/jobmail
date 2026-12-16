import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDatabaseErrorMessage } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

export async function requireUser() {
  try {
    return await getCurrentUser();
  } catch {
    return null;
  }
}

export function sameOriginAllowed(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export function originError() {
  return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
}

export function unauthenticated() {
  return NextResponse.json({ error: "You must be signed in to do that." }, { status: 401 });
}

export function apiError(error: unknown, fallback = "Something went wrong. Please try again.") {
  const message = getDatabaseErrorMessage(error);
  const safeMessage = message.includes("temporarily unavailable") || message.includes("database")
    ? message
    : fallback;
  return NextResponse.json({ error: safeMessage }, { status: 500 });
}

export async function audit(
  userId: string,
  action: string,
  details?: Record<string, unknown>,
  applicationId?: string
) {
  const prisma = getPrismaClient();
  await prisma.auditLog.create({
    data: {
      userId,
      action,
      applicationId,
      details: details ? (details as never) : undefined,
    },
  });
}

export function isEmail(value: unknown): value is string {
  return typeof value === "string" &&
    value.length <= 320 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function cleanEmail(value: string) {
  return value.trim().toLowerCase();
}
