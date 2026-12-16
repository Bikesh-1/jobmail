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
    data: { userId, sessionToken: hashToken(rawToken), expires },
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

  const session = await getPrismaClient().session.findFirst({
    where: {
      sessionToken: hashToken(rawToken),
      expires: { gt: new Date() },
    },
    select: { user: { select: { id: true, name: true, email: true } } },
  });

  return session?.user ?? null;
}

export async function destroyCurrentSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (rawToken) {
    await getPrismaClient().session.deleteMany({
      where: { sessionToken: hashToken(rawToken) },
    });
  }
  cookieStore.delete(SESSION_COOKIE);
}

function collectErrorSignals(error: unknown) {
  const signals: string[] = [];
  const seen = new Set<unknown>();
  let current: unknown = error;

  for (let depth = 0; depth < 5 && current && !seen.has(current); depth += 1) {
    seen.add(current);
    if (typeof current === "object") {
      const item = current as { code?: unknown; errorCode?: unknown; message?: unknown; cause?: unknown };
      if (typeof item.code === "string") signals.push(item.code);
      if (typeof item.errorCode === "string") signals.push(item.errorCode);
      if (typeof item.message === "string") signals.push(item.message);
      current = item.cause;
    } else if (typeof current === "string") {
      signals.push(current);
      break;
    } else {
      break;
    }
  }
  return signals.join(" ").toLowerCase();
}

export function getDatabaseErrorMessage(error: unknown) {
  const signals = collectErrorSignals(error);

  if (!process.env.DATABASE_URL) {
    return "DATABASE_URL is missing. Add your Neon pooled connection string to the app's environment variables.";
  }
  if (signals.includes("p2021") || signals.includes("p2022")) {
    return "JobMail database tables are not ready. Run npx prisma db push using the Neon DIRECT_URL, then redeploy/restart the app.";
  }
  if (
    signals.includes("p1000") ||
    signals.includes("authentication failed") ||
    signals.includes("password authentication failed") ||
    signals.includes("invalid username or password")
  ) {
    return "Neon rejected the database credentials. Reset the Neon database password if needed, then update both DATABASE_URL and DIRECT_URL.";
  }
  if (
    signals.includes("p1001") || signals.includes("p1002") || signals.includes("p1008") ||
    signals.includes("p1017") || signals.includes("can't reach database server") ||
    signals.includes("could not connect") || signals.includes("connection timed out") ||
    signals.includes("econnrefused") || signals.includes("enotfound") || signals.includes("getaddrinfo")
  ) {
    return "JobMail cannot reach Neon. Check that DATABASE_URL is the full pooled (-pooler) Neon connection string and that the Neon project/compute is active.";
  }
  if (
    signals.includes("invalid url") || signals.includes("invalid connection string") ||
    signals.includes("connection string must start")
  ) {
    return "DATABASE_URL is not a valid PostgreSQL connection string. Copy the complete pooled connection string from Neon Console.";
  }
  if (signals.includes("p1011") || signals.includes("tls") || signals.includes("ssl")) {
    return "Neon rejected the secure database connection. Check that the connection string includes sslmode=require.";
  }
  if (signals.includes("database_url is missing")) {
    return "DATABASE_URL is missing. Add the Neon pooled connection string and restart/redeploy the app.";
  }
  return "The Neon connection failed. Open /api/health for a safe configuration check, then inspect the server logs for the database error code.";
}
