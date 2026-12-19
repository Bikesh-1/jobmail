"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BrainCircuit, CheckCircle2, Clock3, Inbox, Loader2, Mail, RefreshCw, Send, Sparkles } from "lucide-react";

type Message = {
  id: string; direction: "INBOUND" | "OUTBOUND"; fromAddress: string;
  toAddresses: string[]; subject: string | null; textBody: string | null;
  sentAt: string | null; receivedAt: string | null; createdAt: string;
};
type Thread = {
  id: string; subject: string | null; snippet: string | null; lastMessageAt: string | null;
  unreadCount: number; aiCategory?: string | null; aiSummary?: string | null; aiPriority?: string | null;
  aiAnalyzedAt?: string | null;
  application?: { id: string; companySnapshot: string | null; jobTitle: string | null; recipientEmailSnapshot: string } | null;
  messages: Message[];
};
type Intelligence = { category: string; priority: string; summary: string; suggestedReply: string };
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store",
    headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...(init?.headers ?? {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data as T;
}
function label(value?: string | null) {
  return (value ?? "OTHER").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}
export default function RepliesClient() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState<Thread | null>(null);
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const data = await api<{ threads: Thread[] }>("/api/inbox");
    setThreads(data.threads);
  }, []);
  useEffect(() => { void load().catch(e => setError(e.message)); }, [load]);
  const visible = useMemo(() => threads.filter(t =>
    (filter === "ALL" || t.aiCategory === filter) &&
    [t.subject, t.snippet, t.application?.companySnapshot, t.messages[0]?.fromAddress].join(" ").toLowerCase().includes(search.toLowerCase())
  ), [threads, filter, search]);
  async function open(id: string) {
    setBusy("open"); setError(""); setNotice("");
    try {
      const data = await api<{ thread: Thread }>("/api/inbox/" + id);
      setActive(data.thread); setDraft("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not open conversation."); }
    finally { setBusy(""); }
  }
  async function sync() {
    setBusy("sync"); setError(""); setNotice("");
    try {
      const result = await api<{ imported: number }>("/api/inbox/sync", { method: "POST", body: "{}" });
      await load(); setNotice(result.imported + " new email(s) synced from Gmail.");
    } catch (e) { setError(e instanceof Error ? e.message : "Sync failed."); }
    finally { setBusy(""); }
  }
  async function analyze() {
    if (!active) return;
    setBusy("analyze"); setError(""); setNotice("");
    try {
      const result = await api<{ intelligence: Intelligence }>("/api/inbox/" + active.id + "/intelligence", { method: "POST", body: "{}" });
      setActive(current => current ? { ...current, aiCategory: result.intelligence.category, aiPriority: result.intelligence.priority, aiSummary: result.intelligence.summary, aiAnalyzedAt: new Date().toISOString() } : current);
      setDraft(result.intelligence.suggestedReply); setNotice("Conversation analyzed. Review the suggested reply before sending.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "AI analysis failed."); }
    finally { setBusy(""); }
  }
  async function sendReply() {
    if (!active || !draft.trim()) return;
    if (!window.confirm("Send this reply to the recruiter?")) return;
    setBusy("send"); setError(""); setNotice("");
    try {
      await api("/api/inbox/" + active.id + "/reply", { method: "POST", body: JSON.stringify({ text: draft }) });
      const data = await api<{ thread: Thread }>("/api/inbox/" + active.id);
      setActive(data.thread); setDraft(""); setNotice("Reply sent through Gmail.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not send reply."); }
    finally { setBusy(""); }
  }
  return <main className="min-h-screen bg-[#f7f8fa] px-4 py-8 text-slate-950 sm:px-8">
    <div className="mx-auto max-w-7xl">
      <Link href="/dashboard" className="mb-7 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-950"><ArrowLeft size={15}/> Back to dashboard</Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><div className="text-[11px] font-semibold tracking-[.18em] text-red-500">JOBMAIL INTELLIGENCE</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.05em]">Smart replies</h1><p className="mt-2 text-sm text-slate-500">Understand recruiter responses and prepare thoughtful replies with AI.</p></div>
        <button onClick={() => void sync()} disabled={busy !== ""} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold disabled:opacity-50"><RefreshCw size={15} className={busy === "sync" ? "animate-spin" : ""}/> Sync Gmail</button>
      </div>
      {error && <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
      <div className="mt-7 grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-4"><div className="relative"><Inbox size={15} className="absolute left-3 top-3 text-slate-400"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search recruiter emails" className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-400"/></div>
            <div className="mt-3 flex flex-wrap gap-1.5">{["ALL","INTERVIEW","ASSESSMENT","POSITIVE","REJECTION","REFERRAL","OTHER"].map(v=><button key={v} onClick={()=>setFilter(v)} className={"rounded-full px-2.5 py-1.5 text-[10px] font-semibold "+(filter===v?"bg-slate-950 text-white":"bg-slate-100 text-slate-600")}>{v==="ALL"?"All":label(v)}</button>)}</div>
          </div>
          <div className="max-h-[68vh] overflow-y-auto divide-y divide-slate-100">
            {visible.map(t=><button key={t.id} onClick={()=>void open(t.id)} className={"w-full p-4 text-left hover:bg-slate-50 "+(active?.id===t.id?"bg-slate-50":"")}>
              <div className="flex items-start justify-between gap-2"><div className="truncate text-sm font-semibold">{t.application?.companySnapshot || t.messages[0]?.fromAddress || "Email conversation"}</div>{t.aiPriority==="HIGH"&&<span className="rounded-full bg-red-50 px-2 py-0.5 text-[9px] font-bold text-red-600">HIGH</span>}</div>
              <div className="mt-1 truncate text-xs text-slate-600">{t.subject || "(no subject)"}</div>
              <div className="mt-2 line-clamp-2 text-[11px] leading-5 text-slate-400">{t.snippet || t.messages[0]?.textBody || "No preview available"}</div>
              <div className="mt-3 flex items-center justify-between"><span className="text-[10px] text-slate-400">{t.aiCategory?label(t.aiCategory):"Not analyzed"}</span><span className="text-[10px] text-slate-400">{t.lastMessageAt?new Date(t.lastMessageAt).toLocaleDateString():""}</span></div>
            </button>)}
            {!visible.length&&<div className="p-8 text-center text-sm text-slate-400">No conversations found. Sync Gmail to load replies.</div>}
          </div>
        </aside>
        <section className="min-h-[580px] rounded-2xl border border-slate-200 bg-white">
          {!active?<div className="grid min-h-[580px] place-items-center p-8 text-center"><div><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100"><Mail size={20}/></span><h2 className="mt-4 text-lg font-semibold">Select a conversation</h2><p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">Choose a recruiter email to read the thread, classify the response and draft a reply.</p></div></div>:<>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5"><div><div className="text-[10px] font-semibold tracking-widest text-slate-400">RECRUITER THREAD</div><h2 className="mt-2 text-lg font-semibold">{active.subject || "(no subject)"}</h2><p className="mt-1 text-xs text-slate-500">{active.application?.companySnapshot || active.messages.find(m=>m.direction==="INBOUND")?.fromAddress || "Unknown sender"} {active.application?.jobTitle?"· "+active.application.jobTitle:""}</p></div><button onClick={()=>void analyze()} disabled={busy!==""} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{busy==="analyze"?<Loader2 size={14} className="animate-spin"/>:<BrainCircuit size={14}/>} Analyze with AI</button></div>
            <div className="max-h-[340px] space-y-3 overflow-y-auto p-5">{active.messages.map(m=><article key={m.id} className={"rounded-xl border p-4 "+(m.direction==="INBOUND"?"border-slate-200 bg-white":"border-slate-100 bg-slate-50")}><div className="flex flex-wrap justify-between gap-2 text-[11px]"><b>{m.direction==="INBOUND"?m.fromAddress:"You"}</b><span className="text-slate-400">{new Date(m.sentAt||m.receivedAt||m.createdAt).toLocaleString()}</span></div><p className="mt-3 whitespace-pre-wrap text-xs leading-6 text-slate-700">{m.textBody||"No plain-text content available."}</p></article>)}</div>
            {(active.aiSummary||active.aiCategory)&&<div className="mx-5 rounded-xl border border-violet-100 bg-violet-50/60 p-4"><div className="flex items-center gap-2 text-xs font-semibold"><Sparkles size={14}/> AI conversation insight</div><div className="mt-3 flex flex-wrap gap-2"><span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold">{label(active.aiCategory)}</span><span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold">Priority: {label(active.aiPriority)}</span></div><p className="mt-3 text-xs leading-6 text-slate-700">{active.aiSummary}</p><p className="mt-2 text-[10px] text-slate-400">AI output can be wrong. Verify details before acting.</p></div>}
            <div className="border-t border-slate-100 p-5"><div className="mb-2 flex items-center justify-between"><label htmlFor="reply-draft" className="text-xs font-semibold">Reply draft</label><span className="text-[10px] text-slate-400">Review before sending</span></div><textarea id="reply-draft" value={draft} onChange={e=>setDraft(e.target.value)} rows={6} placeholder="Analyze the conversation to generate a suggested reply, or write your own..." className="w-full resize-y rounded-xl border border-slate-200 p-3 text-sm leading-6 outline-none focus:border-slate-400"/><div className="mt-3 flex flex-wrap items-center justify-between gap-3"><span className="text-[10px] text-slate-400">Sent using your connected Gmail mailbox.</span><button onClick={()=>void sendReply()} disabled={!draft.trim()||busy!==""} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40">{busy==="send"?<Loader2 size={14} className="animate-spin"/>:<Send size={14}/>} Send reply</button></div></div>
          </>}
        </section>
      </div>
      <p className="mt-5 flex items-center gap-2 text-[11px] text-slate-400"><Clock3 size={13}/> AI analysis is on-demand. Nothing is auto-sent or auto-classified without your action.</p>
    </div>
  </main>;
}
