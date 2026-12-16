import { NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
  const hasDirectUrl = Boolean(process.env.DIRECT_URL);
  let pooledEndpoint = false;

  if (process.env.DATABASE_URL) {
    try {
      pooledEndpoint = new URL(process.env.DATABASE_URL).hostname.includes("-pooler");
    } catch {
      return NextResponse.json({
        status: "error",
        database: "invalid_connection_string",
        checks: { hasDatabaseUrl, hasDirectUrl, pooledEndpoint: false },
        hint: "DATABASE_URL must be the complete PostgreSQL pooled connection string copied from Neon Console.",
      }, { status: 503 });
    }
  }

  if (!hasDatabaseUrl) {
    return NextResponse.json({
      status: "error",
      database: "not_configured",
      checks: { hasDatabaseUrl, hasDirectUrl, pooledEndpoint },
      hint: "Set DATABASE_URL to the Neon pooled connection string. DIRECT_URL is for Prisma schema commands.",
    }, { status: 503 });
  }

  try {
    const prisma = getPrismaClient();
    await prisma.$queryRawUnsafe("SELECT 1");
    const tables = await prisma.$queryRawUnsafe<Array<{ users: string | null; sessions: string | null }>>(
      "SELECT to_regclass('public.\"User\"')::text AS users, to_regclass('public.\"Session\"')::text AS sessions"
    );
    const schemaReady = Boolean(tables[0]?.users && tables[0]?.sessions);

    return NextResponse.json({
      status: schemaReady ? "ok" : "schema_not_ready",
      database: "connected",
      schema: schemaReady ? "ready" : "missing_tables",
      checks: { hasDatabaseUrl, hasDirectUrl, pooledEndpoint },
      hint: schemaReady
        ? "Neon connection and required authentication tables are ready."
        : "Neon is reachable, but JobMail tables are missing. Run npx prisma db push using DIRECT_URL.",
      timestamp: new Date().toISOString(),
    }, { status: schemaReady ? 200 : 503 });
  } catch (error) {
    console.error("JobMail health check failed:", error);
    return NextResponse.json({
      status: "error",
      database: "connection_failed",
      checks: { hasDatabaseUrl, hasDirectUrl, pooledEndpoint },
      hint: "Check the Neon pooled DATABASE_URL, database password, Neon project status and hosting environment variables. See server logs for the error code.",
    }, { status: 503 });
  }
}
