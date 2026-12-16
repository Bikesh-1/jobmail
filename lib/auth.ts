import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getPrismaClient } from "@/lib/prisma";

const SESSION_COOKIE = "jobmail_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createUserSession(userId: string) {
  const rawToken = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  const prisma = getPrismaClient();

  await prisma.session.create({
    data: {
      userId,
      sessionToken: hashToken(rawToken),
      expires,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;

  if (!rawToken) return null;

  const prisma = getPrismaClient();
  const session = await prisma.session.findFirst({
    where: {
      sessionToken: hashToken(rawToken),
      expires: { gt: new Date() },
    },
    select: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  return session?.user ?? null;
}

export async function destroyCurrentSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;

  if (rawToken) {
    const prisma = getPrismaClient();
    await prisma.session.deleteMany({
      where: { sessionToken: hashToken(rawToken) },
    });
  }

  cookieStore.delete(SESSION_COOKIE);
}

export function getDatabaseErrorMessage(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";

  if (code === "P2021" || code === "P2022") {
    return "JobMail database tables are not ready. Run npx prisma db push after setting DIRECT_URL.";
  }

  if (
    code.startsWith("P1") ||
    (error instanceof Error && error.message.includes("DATABASE_URL is missing"))
  ) {
    return "Database connection is not configured. Add your Neon DATABASE_URL and DIRECT_URL, then try again.";
  }

  return "The database is temporarily unavailable. Check your Neon connection and try again.";
}
