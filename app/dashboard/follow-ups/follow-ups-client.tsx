"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Clock3, Loader2, Mail, RefreshCw, Send } from "lucide-react";

type FollowUp = {
  id: string; company: string; role: string | null; email: string; recipientName: string | null;
  subject: string; lastActivityAt: string | null; threadId: string | null;
};
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store",
    headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...(init?.headers ?? {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data as T;
}
function starter(name: string | null, company: string, role: string | null) {
  return `Hello ${name || "Hiring Team"},

I hope you're doing well. I wanted to follow up on my application${role ? ` for the ${role} role` : ""}${company ? ` at ${company}` : ""}. I'm still very interested in the opportunity and would be grateful for any update on the next steps.

Thank you for your time.

Best regards`;
}
export default function FollowUpsClient() {
  const [items, setItems] = useState<FollowUp[]>([]);
  const [days, setDays] = useState(7);
  const [active, setActive] = useState<FollowUp | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    const data = await api<{ applications: FollowUp[]; followUpDays: number }>("/api/follow-ups");
    setItems(data.applications); setDays(data.followUpDays);
  }, []);
  useEffect(() => { void load().catch(e => setError(e.message)); }, [load]);
  function compose(item: FollowUp) {
    setActive(item); setDraft(starter(item.recipientName, item.company, item.role)); setError(""); setNotice("");
  }
  async function send() {
    if (!active || !draft.trim()) return;
    if (!window.confirm(`Send this follow-up to ${active.email}? Please review the message first.`)) return;
    setBusy("send"); setError(""); setNotice("");
    try {
      await api(`/api/follow-ups/${active.id}/send`, { method: "POST", body: JSON.stringify({ text: draft }) });
      setNotice("Follow-up sent through Gmail."); setActive(null); setDraft(""); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not send follow-up."); }
    finally { setBusy(""); }
  }
  return <main className="min-h-screen bg-[#f7f8fa] px-4 py-8 text-slate-950 sm:px-8">
    <div className="mx-auto max-w-6xl">
      <Link href="/dashboard" className="mb-7 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-950"><ArrowLeft size={15}/> Back to dashboard</Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><div className="text-[11px] font-semibold tracking-[.18em] text-red-500">JOBMAIL WORKFLOW</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.05em]">Follow-up reminders</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Applications with no activity for {days} days appear here. Review each draft and confirm before sending.</p></div>
        <button onClick={() => { setBusy("refresh"); void load().catch(e => setError(e.message)).finally(() => setBusy("")); }} disabled={busy!==""} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold disabled:opacity-50"><RefreshCw size={15} className={busy==="refresh"?"animate-spin":""}/> Refresh</button>
      </div>
      {error&&<div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice&&<div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
      <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold">Needs a follow-up</h2><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold">{items.length}</span></div>
          <div className="divide-y divide-slate-100">
            {items.map(item=><button key={item.id} onClick={()=>compose(item)} className={"w-full p-5 text-left hover:bg-slate-50 "+(active?.id===item.id?"bg-slate-50":"")}>
              <div className="flex flex-wrap items-center justify-between gap-2"><div className="text-sm font-semibold">{item.company}</div><span className="text-[10px] text-slate-400">{item.lastActivityAt?new Date(item.lastActivityAt).toLocaleDateString():"Date unavailable"}</span></div>
              <div className="mt-1 text-xs text-slate-500">{item.role||"Application"} · {item.email}</div>
              <div className="mt-2 truncate text-xs text-slate-400">{item.subject}</div>
            </button>)}
            {!items.length&&<div className="p-12 text-center"><Clock3 size={24} className="mx-auto text-slate-300"/><h3 className="mt-3 text-sm font-semibold">You're all caught up</h3><p className="mt-2 text-xs leading-5 text-slate-500">No sent applications have crossed your {days}-day follow-up interval.</p></div>}
          </div>
        </section>
        <section className="min-h-[360px] rounded-2xl border border-slate-200 bg-white p-5">
          {!active?<div className="grid min-h-[310px] place-items-center text-center"><div><Mail size={24} className="mx-auto text-slate-300"/><h2 className="mt-3 text-sm font-semibold">Select an application</h2><p className="mt-2 text-xs leading-5 text-slate-500">Choose an item to prepare a follow-up draft.</p></div></div>:<>
            <div className="text-[10px] font-semibold tracking-widest text-slate-400">REVIEW BEFORE SENDING</div><h2 className="mt-2 text-lg font-semibold">{active.company}</h2><p className="mt-1 text-xs text-slate-500">{active.email}</p>
            <label htmlFor="follow-up-draft" className="mt-5 block text-xs font-semibold">Message</label>
            <textarea id="follow-up-draft" value={draft} onChange={e=>setDraft(e.target.value)} rows={12} className="mt-2 w-full resize-y rounded-xl border border-slate-200 p-3 text-xs leading-6 outline-none focus:border-slate-400"/>
            <p className="mt-2 text-[10px] leading-5 text-slate-400">This is a suggested template, not an AI-generated or automatically sent email.</p>
            <button onClick={()=>void send()} disabled={!draft.trim()||busy!==""} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-xs font-semibold text-white disabled:opacity-40">{busy==="send"?<Loader2 size={14} className="animate-spin"/>:<Send size={14}/>} Confirm & send follow-up</button>
          </>}
        </section>
      </div>
      <p className="mt-5 flex items-center gap-2 text-[11px] text-slate-400"><Clock3 size={13}/> Reminders are based on your Settings follow-up interval. Nothing is sent without your confirmation.</p>
    </div>
  </main>;
}
