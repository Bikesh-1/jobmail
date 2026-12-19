import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import RepliesClient from "./replies-client";

export const dynamic = "force-dynamic";

export default async function SmartRepliesPage() {
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/login");
  return <RepliesClient />;
}
