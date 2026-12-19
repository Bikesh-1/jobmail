import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/login");
  const prisma = getPrismaClient();
  const [total, sent, replies, interviews, offers, rejected, grouped] = await Promise.all([
    prisma.application.count({ where: { userId: user.id } }),
    prisma.application.count({ where: { userId: user.id, status: { in: ["SENT", "REPLIED", "INTERVIEW", "OFFER", "REJECTED"] } } }),
    prisma.application.count({ where: { userId: user.id, status: { in: ["REPLIED", "INTERVIEW", "OFFER"] } } }),
    prisma.application.count({ where: { userId: user.id, status: "INTERVIEW" } }),
    prisma.application.count({ where: { userId: user.id, status: "OFFER" } }),
    prisma.application.count({ where: { userId: user.id, status: "REJECTED" } }),
    prisma.application.groupBy({ by: ["status"], where: { userId: user.id }, _count: { _all: true } }),
  ]);
  const metrics = [
    ["Applications tracked", total], ["Outreach sent", sent], ["Positive replies", replies],
    ["Interviews", interviews], ["Offers", offers], ["Rejections", rejected],
  ];
  return <main className="min-h-screen bg-[#f7f7f6] px-4 py-8 text-neutral-900 md:px-8"><div className="mx-auto max-w-5xl">
    <Link href="/dashboard" className="text-sm text-neutral-500">← Dashboard</Link><p className="mt-7 text-xs font-semibold uppercase tracking-[.2em] text-neutral-400">Performance overview</p><h1 className="mt-2 text-3xl font-semibold">Application analytics</h1><p className="mt-2 text-sm text-neutral-500">Your job-search funnel, calculated from your saved application records.</p>
    <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{metrics.map(([label, value]) => <div key={label} className="rounded-2xl border border-neutral-200 bg-white p-5"><p className="text-xs text-neutral-500">{label}</p><p className="mt-3 text-3xl font-semibold">{value}</p></div>)}</div>
    <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-5"><h2 className="text-sm font-semibold">Conversion</h2><div className="mt-4 grid gap-4 sm:grid-cols-2"><div><p className="text-xs text-neutral-500">Reply rate</p><p className="mt-1 text-2xl font-semibold">{sent ? Math.round(replies / sent * 100) : 0}%</p><p className="text-xs text-neutral-400">{replies} positive/reply-stage records from {sent} sent-stage applications</p></div><div><p className="text-xs text-neutral-500">Interview rate</p><p className="mt-1 text-2xl font-semibold">{sent ? Math.round(interviews / sent * 100) : 0}%</p><p className="text-xs text-neutral-400">{interviews} interviews from {sent} sent-stage applications</p></div></div></section>
    <section className="mt-5 rounded-2xl border border-neutral-200 bg-white p-5"><h2 className="text-sm font-semibold">Pipeline breakdown</h2><div className="mt-4 space-y-3">{grouped.map(row => <div key={row.status} className="flex items-center gap-3"><span className="w-28 text-xs text-neutral-600">{row.status.replaceAll("_", " ")}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-100"><div className="h-full rounded-full bg-neutral-900" style={{ width: total ? `${row._count._all / total * 100}%` : "0%" }}/></div><span className="w-8 text-right text-xs tabular-nums">{row._count._all}</span></div>)}</div></section>
    <p className="mt-5 text-xs leading-5 text-neutral-400">Rates are descriptive, not predictive. The reply-stage numerator includes REPLIED, INTERVIEW and OFFER statuses; records without a tracked application may not be represented.</p>
  </div></main>;
}
