import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import ActivityTimeline from "./timeline";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export default async function ActivityPage({ params }: Props) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/login");
  const { id } = await params;
  return <ActivityTimeline applicationId={id} />;
}
