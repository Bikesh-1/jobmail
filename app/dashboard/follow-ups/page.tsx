import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import FollowUpsClient from "./follow-ups-client";

export const dynamic = "force-dynamic";

export default async function FollowUpsPage() {
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/login");
  return <FollowUpsClient />;
}
