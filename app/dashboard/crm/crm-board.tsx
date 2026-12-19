"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, RefreshCw } from "lucide-react";

type Status = "DRAFT" | "READY" | "SENT" | "REPLIED" | "INTERVIEW" | "OFFER" | "REJECTED" | "WITHDRAWN";
type App = { id: string; status: Status; companySnapshot: string | null; jobTitle: string | null; recipientEmailSnapshot: string; updatedAt: string; job?: { jobUrl: string | null } | null };
const columns: { status: Status; title: string }[] = [
  { status: "DRAFT", title: "Draft" }, { status: "READY", title: "Ready" }, { status: "SENT", title: "Applied" },
  { status: "REPLIED", title: "Replied" }, { status: "INTERVIEW", title: "Interview" }, { status: "OFFER", title: "Offer" },
  { status: "REJECTED", title: "Rejected" }, { status: "WITHDRAWN", title: "Withdrawn" },
];

export default function CrmBoard() {
  const [items, setItems] = useState<App[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [draggingId, setDraggingId] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/applications", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load applications.");
      setItems(data.applications);
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load CRM."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function move(id: string, status: Status) {
    const previous = items;
    setItems(current => current.map(item => item.id === id ? { ...item, status } : item));
    setBusy(id); setError("");
    try {
      const response = await fetch("/api/applications/" + id, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update application.");
    } catch (e) { setItems(previous); setError(e instanceof Error ? e.message : "Update failed."); }
    finally { setBusy(""); }
  }

  return <main className="min-h-screen bg-[#f7f7f6] px-4 py-8 text-neutral-900 md:px-8">
    <div className="mx-auto max-w-[1500px]">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-neutral-500 hover:text-black"><ArrowLeft size={16}/> Dashboard</Link>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-neutral-400">JobMail CRM</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Application pipeline</h1><p className="mt-2 text-sm text-neutral-500">Move applications through your hiring journey. Changes are saved to your account.</p></div>
        <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-sm"><RefreshCw size={15}/> Refresh</button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading ? <p className="py-16 text-center text-sm text-neutral-500">Loading your pipeline…</p> : <div className="mt-8 grid gap-4 xl:grid-cols-4 md:grid-cols-2">
        {columns.map(column => <section key={column.status} onDragOver={event => event.preventDefault()} onDrop={() => { if (draggingId && column.status !== "SENT") void move(draggingId, column.status); setDraggingId(""); }} className="min-h-64 rounded-2xl border border-neutral-200 bg-white p-3">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">{column.title}</h2><span className="rounded-full bg-neutral-100 px-2 py-1 text-xs text-neutral-500">{items.filter(item => item.status === column.status).length}</span></div>
          <div className="space-y-2">
            {items.filter(item => item.status === column.status).map(item => <article key={item.id} draggable onDragStart={() => setDraggingId(item.id)} onDragEnd={() => setDraggingId("")} className={"cursor-grab rounded-xl border border-neutral-200 p-3 active:cursor-grabbing " + (draggingId === item.id ? "opacity-50" : "")}>
              <p className="text-sm font-semibold">{item.jobTitle || "Role not specified"}</p><p className="mt-1 text-xs text-neutral-600">{item.companySnapshot || item.recipientEmailSnapshot}</p><p className="mt-1 truncate text-[11px] text-neutral-400">{item.recipientEmailSnapshot}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <Link href={`/dashboard/activity/${item.id}`} className="text-xs font-medium underline underline-offset-2">Timeline</Link>
                {item.job?.jobUrl && <a href={item.job.jobUrl} target="_blank" rel="noreferrer" aria-label="Open job posting"><ExternalLink size={13}/></a>}
              </div>
              <label className="mt-3 block text-[11px] text-neutral-500">Move to</label>
              <select aria-label={`Move ${item.jobTitle || "application"} to status`} disabled={busy === item.id} value={item.status} onChange={event => void move(item.id, event.target.value as Status)} className="mt-1 w-full rounded-lg border border-neutral-200 bg-neutral-50 px-2 py-2 text-xs">
                {columns.map(option => <option key={option.status} value={option.status} disabled={option.status === "SENT" && item.status !== "SENT"}>{option.status === "SENT" ? "Sent (via email workflow)" : option.title}</option>)}
              </select>
            </article>)}
            {items.every(item => item.status !== column.status) && <p className="rounded-xl border border-dashed border-neutral-200 px-3 py-7 text-center text-xs text-neutral-400">No applications</p>}
          </div>
        </section>)}
      </div>}
    </div>
  </main>;
}
