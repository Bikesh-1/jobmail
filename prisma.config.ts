import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Neon stores local credentials in .env.local; support .env as a fallback.
config({ path: [".env.local", ".env"] });

// Do not fall back to DATABASE_URL here: it may be Neon pooled. Prisma CLI schema
// operations should use the direct (non-pooler) connection string only.
const directUrl =
  process.env.DIRECT_URL ??
  "postgresql://placeholder:placeholder@localhost:5432/jobmail";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // Prisma CLI uses the direct Neon endpoint for schema changes.
    url: directUrl,
  },
});
