import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import JobsClient from "./jobs-client";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/login");
  return <JobsClient />;
}
