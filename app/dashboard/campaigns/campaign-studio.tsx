"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { CalendarClock, FileSpreadsheet, Loader2, Pause, Play, Send, Users } from "lucide-react";

type Contact = { email: string; fullName?: string; company?: string; roleTitle?: string };
type Campaign = { id: string; name: string; status: string; scheduledAt: string | null; total: number; sent: number; failed: number; pending: number; opened: number; clicked: number; trackingEnabled: boolean; };

function parseCsvLine(line: string) {
  const values: string[] = [];
  let current = "", quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"' && line[i + 1] === '"' && quoted) { current += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { values.push(current.trim()); current = ""; }
    else current += char;
  }
  values.push(current.trim());
  return values;
}

function parseCsv(value: string): Contact[] {
  const lines = value.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((item) => item.toLowerCase().replace(/[^a-z]/g, ""));
  const emailIndex = headers.findIndex((item) => ["email", "emailaddress"].includes(item));
  if (emailIndex < 0) throw new Error("CSV needs an Email column.");
  const index = (names: string[]) => headers.findIndex((item) => names.includes(item));
  const nameIndex = index(["name", "fullname", "recipientname"]);
  const companyIndex = index(["company", "organization"]);
  const roleIndex = index(["role", "jobtitle", "roletitle"]);
  const unique = new Map<string, Contact>();
  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line);
    const email = (cells[emailIndex] ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
    unique.set(email, {
      email,
      ...(nameIndex >= 0 && cells[nameIndex] ? { fullName: cells[nameIndex] } : {}),
      ...(companyIndex >= 0 && cells[companyIndex] ? { company: cells[companyIndex] } : {}),
      ...(roleIndex >= 0 && cells[roleIndex] ? { roleTitle: cells[roleIndex] } : {}),
    });
  }
  return Array.from(unique.values()).slice(0, 100);
}

export default function CampaignStudio() {
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("Hi {{name}},\n\nI came across {{company}} and wanted to reach out about opportunities related to {{role}}.\n\nWould you be open to a brief conversation?\n\nBest regards");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [scheduledAt, setScheduledAt] = useState("");
  const [trackingEnabled, setTrackingEnabled] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadCampaigns() {
    const response = await fetch("/api/campaigns");
    const data = await response.json();
    if (response.ok) setCampaigns(data.campaigns ?? []);
  }
  useEffect(() => { void loadCampaigns(); }, []);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(""); setMessage("");
    try {
      if (file.size > 1_000_000) throw new Error("CSV file must be smaller than 1 MB.");
      const parsed = parseCsv(await file.text());
      if (!parsed.length) throw new Error("No valid email addresses found. Check your CSV headers and rows.");
      setContacts(parsed);
      setMessage(`Loaded ${parsed.length} unique valid contacts. Opted-out contacts will be excluded when saved.`);
    } catch (err) {
      setContacts([]);
      setError(err instanceof Error ? err.message : "Could not read this CSV.");
    } finally { event.target.value = ""; }
  }

  async function createCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/campaigns", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, subject, body, recipients: contacts, scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null, trackingEnabled }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not create campaign.");
      setMessage(`Campaign saved with ${data.campaign.recipientCount} eligible recipients. ${scheduledAt ? "It is scheduled." : "It is saved as a draft."}`);
      setName(""); setSubject(""); setContacts([]); setScheduledAt(""); setTrackingEnabled(false);
      await loadCampaigns();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create campaign."); }
    finally { setLoading(false); }
  }

  async function updateStatus(campaign: Campaign, status: "PAUSED" | "SCHEDULED") {
    setError(""); setMessage("");
    const response = await fetch("/api/campaigns", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: campaign.id, status }) });
    const data = await response.json();
    if (!response.ok) setError(data.error ?? "Could not update campaign.");
    else setMessage(status === "PAUSED" ? "Campaign paused." : "Campaign resumed.");
    await loadCampaigns();
  }

  return <div className="space-y-7">
    <header className="space-y-3">
      <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700"><Users size={14}/> CAMPAIGN WORKSPACE</div>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Reach out with care.</h1>
      <p className="max-w-2xl text-sm leading-6 text-slate-500">Import a contact list, personalize your message and schedule a reviewed campaign. Every recipient is sent an individual email.</p>
    </header>

    <form onSubmit={createCampaign} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-2"><FileSpreadsheet size={18}/><h2 className="font-semibold">Create a campaign</h2></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Campaign name" value={name} onChange={setName} placeholder="e.g. Backend internship outreach" />
        <Field label="Email subject" value={subject} onChange={setSubject} placeholder="e.g. Exploring opportunities at {{company}}" />
      </div>
      <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">Email body</span><textarea required value={body} onChange={(e) => setBody(e.target.value)} rows={8} className="w-full rounded-xl border border-slate-200 p-3 text-sm leading-6 outline-none focus:border-slate-500"/><span className="mt-2 block text-xs text-slate-400">Personalization: {"{{name}}"}, {"{{company}}"}, {"{{role}}"}</span></label>
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
        <label className="block"><span className="mb-2 block text-sm font-semibold">Import contacts (CSV)</span><input type="file" accept=".csv,text/csv" onChange={handleFile} className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-950 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white"/></label>
        <p className="mt-3 text-xs leading-5 text-slate-500">Required column: <b>Email</b>. Optional columns: Name, Company, Role. Up to 100 unique valid contacts per campaign; CSV is parsed in your browser.</p>
        <p className="mt-2 text-sm font-medium text-slate-700">{contacts.length} contacts ready</p>
        {contacts.length > 0 && <div className="mt-3 max-h-32 overflow-auto rounded-lg border border-slate-200 bg-white text-xs">{contacts.slice(0, 8).map((contact) => <div key={contact.email} className="border-b border-slate-100 px-3 py-2">{contact.email}{contact.company ? " · " + contact.company : ""}</div>)}</div>}
      </div>
      <label className="block max-w-sm"><span className="mb-2 block text-sm font-medium text-slate-700">Schedule (optional)</span><input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} min={new Date(Date.now() + 60000).toISOString().slice(0,16)} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-slate-500"/><span className="mt-2 block text-xs text-slate-400">Requires a configured external cron to call /api/cron/campaigns.</span></label>
      <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm"><input type="checkbox" checked={trackingEnabled} onChange={(event) => setTrackingEnabled(event.target.checked)} className="mt-0.5 size-4 accent-slate-950"/><span><span className="font-semibold text-slate-800">Enable engagement tracking</span><span className="mt-1 block text-xs leading-5 text-slate-500">Record the first tracked open and link click for each recipient. Requires APP_URL on the server. Open metrics can be inaccurate because email clients proxy or block images.</span></span></label>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
      <button disabled={loading || contacts.length === 0} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{loading ? <Loader2 size={16} className="animate-spin"/> : scheduledAt ? <CalendarClock size={16}/> : <Send size={16}/>} {scheduledAt ? "Save scheduled campaign" : "Save campaign draft"}</button>
    </form>

    <section className="space-y-3">
      <h2 className="font-semibold">Your campaigns</h2>
      {campaigns.length === 0 ? <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No campaigns yet. Import a CSV to create your first one.</div> : campaigns.map((campaign) => <article key={campaign.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">{campaign.name}</h3><p className="mt-1 text-xs text-slate-500">{campaign.total} recipients · {campaign.sent} sent · {campaign.failed} failed · {campaign.pending} pending{campaign.trackingEnabled ? ` · ${campaign.opened} opened · ${campaign.clicked} clicked` : ""}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{campaign.status}</span></div>
        {campaign.trackingEnabled && <p className="mt-2 text-xs text-slate-500">Engagement tracking enabled · unique recipients with a tracked open or click</p>}
        {campaign.scheduledAt && <p className="mt-2 text-xs text-slate-500">Scheduled: {new Date(campaign.scheduledAt).toLocaleString()}</p>}
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-slate-900" style={{ width: campaign.total ? `${campaign.sent / campaign.total * 100}%` : "0%" }}/></div>
        {campaign.status === "SCHEDULED" || campaign.status === "SENDING" ? <button type="button" onClick={() => updateStatus(campaign, "PAUSED")} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-slate-600"><Pause size={14}/> Pause</button> : campaign.status === "PAUSED" ? <button type="button" onClick={() => updateStatus(campaign, "SCHEDULED")} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-slate-600"><Play size={14}/> Resume</button> : null}
      </article>)}
    </section>
  </div>;
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">{label}</span><input required value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-slate-500"/></label>;
}
