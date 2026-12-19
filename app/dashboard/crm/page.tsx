import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import CrmBoard from "./crm-board";

export const dynamic = "force-dynamic";

export default async function CrmPage() {
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/login");
  return <CrmBoard />;
}
