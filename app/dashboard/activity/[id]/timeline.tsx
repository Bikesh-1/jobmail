"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Activity } from "lucide-react";

type Event = { id: string; kind: string; action: string; details: unknown; at: string };
type Data = { application: { company: string | null; role: string | null; recruiter: { fullName: string | null; email: string; company: string | null } }; events: Event[] };

export default function ActivityTimeline({ applicationId }: { applicationId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch(`/api/applications/${applicationId}/activity`, { cache: "no-store" })
      .then(async response => { const payload = await response.json(); if (!response.ok) throw new Error(payload.error || "Could not load timeline."); return payload as Data; })
      .then(payload => { if (active) setData(payload); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Could not load timeline."); });
    return () => { active = false; };
  }, [applicationId]);
  return <main className="min-h-screen bg-[#f7f7f6] px-4 py-8 text-neutral-900 md:px-8"><div className="mx-auto max-w-3xl">
    <Link href="/dashboard/crm" className="inline-flex items-center gap-2 text-sm text-neutral-500"><ArrowLeft size={16}/> Application pipeline</Link>
    {error && <p role="alert" className="mt-6 text-sm text-red-600">{error}</p>}
    {!data && !error && <p className="py-16 text-center text-sm text-neutral-500">Loading activity…</p>}
    {data && <><p className="mt-7 text-xs font-semibold uppercase tracking-[.2em] text-neutral-400">Recruiter history</p><h1 className="mt-2 text-3xl font-semibold">{data.application.role || "Application"} · {data.application.company || data.application.recruiter.company || "Company"}</h1><p className="mt-2 text-sm text-neutral-500">{data.application.recruiter.fullName || data.application.recruiter.email}</p>
      <div className="mt-8 space-y-3">{data.events.map(event => <article key={event.id} className="flex gap-4 rounded-2xl border border-neutral-200 bg-white p-4"><span className="mt-1 grid size-9 shrink-0 place-items-center rounded-xl bg-neutral-100">{event.kind === "email" ? <Mail size={16}/> : <Activity size={16}/>}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{event.action.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase())}</p><p className="mt-1 text-xs text-neutral-500">{new Date(event.at).toLocaleString()}</p>{event.kind === "email" && <p className="mt-2 break-words text-xs text-neutral-600">{String((event.details as { subject?: string } | null)?.subject || "Email activity")}</p>}</div></article>)}
      {data.events.length === 0 && <p className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">No recorded activity yet.</p>}</div>
    </>}
  </div></main>;
}
