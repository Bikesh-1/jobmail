import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AiMatchClient from "./ai-match-client";

export const dynamic = "force-dynamic";
export default async function AiMatchPage() {
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/login");
  return <AiMatchClient />;
}
