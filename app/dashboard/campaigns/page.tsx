import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import CampaignStudio from "./campaign-studio";

export const dynamic = "force-dynamic";

export default async function CampaignsPage() {
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/login");
  return (
    <main className="min-h-screen bg-[#f7f8fa] px-4 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/dashboard" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-950">← Back to dashboard</Link>
        <CampaignStudio />
      </div>
    </main>
  );
}
