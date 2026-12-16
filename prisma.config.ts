import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Neon stores local credentials in .env.local; support .env as a fallback.
config({ path: [".env.local", ".env"] });

const directUrl =
  process.env.DIRECT_URL ??
  process.env.DATABASE_URL ??
  "postgresql://placeholder:placeholder@localhost:5432/jobmail";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // Prisma CLI uses the direct Neon endpoint for schema changes.
    url: directUrl,
  },
});
