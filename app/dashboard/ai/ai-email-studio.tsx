"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Check, Copy, Loader2, Sparkles } from "lucide-react";

type Action = "compose" | "subject" | "rewrite" | "follow_up" | "reply" | "shorten" | "grammar" | "score";

const actions: { value: Action; label: string; description: string }[] = [
  { value: "compose", label: "Write an email", description: "Create personalized job outreach from role and candidate details." },
  { value: "follow_up", label: "Follow-up", description: "Write a polite follow-up based on your previous message." },
  { value: "reply", label: "Draft a reply", description: "Prepare a response to a recruiter's email." },
  { value: "subject", label: "Subject lines", description: "Generate five concise subject line options." },
  { value: "rewrite", label: "Improve email", description: "Make your draft clearer and more professional." },
  { value: "shorten", label: "Shorten email", description: "Keep the important details and remove the fluff." },
  { value: "grammar", label: "Fix grammar", description: "Correct grammar and awkward phrasing." },
  { value: "score", label: "Email review", description: "Get a quality score and actionable improvements." },
];

export default function AiEmailStudio() {
  const [action, setAction] = useState<Action>("compose");
  const [tone, setTone] = useState("professional");
  const [recipientName, setRecipientName] = useState("");
  const [company, setCompany] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [context, setContext] = useState("");
  const [draft, setDraft] = useState("");
  const [instructions, setInstructions] = useState("");
  const [result, setResult] = useState("");
  const [provider, setProvider] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult("");
    setCopied(false);
    try {
      const response = await fetch("/api/ai/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action, tone, recipientName, company, jobTitle, jobDescription,
          resumeText, context, draft, instructions,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not generate email.");
      setResult(data.result);
      setProvider(data.provider ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function copyResult() {
    await navigator.clipboard.writeText(result);
    setCopied(true);
  }

  const selected = actions.find((item) => item.value === action)!;
  const needsDraft = ["rewrite", "shorten", "grammar", "score"].includes(action);
  const needsContext = ["follow_up", "reply"].includes(action);

  return (
    <div className="space-y-7">
      <header className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
          <Sparkles size={14} /> JOBMAIL AI STUDIO
        </div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Write better emails. Apply smarter.</h1>
        <p className="max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
          Create thoughtful job outreach, follow-ups and recruiter replies. Review every draft before sending.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.85fr)]">
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <label className="mb-2 block text-sm font-semibold">What do you want to do?</label>
            <div className="grid grid-cols-2 gap-2">
              {actions.map((item) => (
                <button key={item.value} type="button" onClick={() => setAction(item.value)}
                  className={`rounded-xl border p-3 text-left transition ${action === item.value ? "border-slate-950 bg-slate-950 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"}`}>
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className={`mt-1 block text-xs leading-5 ${action === item.value ? "text-slate-300" : "text-slate-500"}`}>{item.description}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Recruiter name" value={recipientName} onChange={setRecipientName} placeholder="e.g. Priya Sharma" />
            <Field label="Company" value={company} onChange={setCompany} placeholder="e.g. Acme Technologies" />
            <Field label="Job title" value={jobTitle} onChange={setJobTitle} placeholder="e.g. Software Engineer Intern" />
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700">Writing tone</span>
              <select value={tone} onChange={(e) => setTone(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-slate-500">
                <option value="professional">Professional</option><option value="friendly">Friendly</option><option value="formal">Formal</option><option value="confident">Confident</option><option value="concise">Concise</option>
              </select>
            </label>
          </div>

          <TextArea label="Job description" value={jobDescription} onChange={setJobDescription} placeholder="Paste the job description here..." />
          <TextArea label="Resume highlights" value={resumeText} onChange={setResumeText} placeholder="Paste relevant skills, projects and experience. Don't include anything you can't verify." />
          {needsContext && <TextArea label="Previous email / recruiter message" value={context} onChange={setContext} placeholder="Paste the earlier conversation or recruiter email..." required />}
          {needsDraft && <TextArea label="Your email draft" value={draft} onChange={setDraft} placeholder="Paste the email you want to improve or review..." required />}
          {!needsContext && !needsDraft && action !== "subject" && <TextArea label="Extra context (optional)" value={context} onChange={setContext} placeholder="Add any useful context..." />}
          <TextArea label="Additional instructions (optional)" value={instructions} onChange={setInstructions} placeholder="e.g. Mention my React and Node.js project briefly." />

          <button disabled={loading} type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60">
            {loading ? <><Loader2 size={17} className="animate-spin" /> Generating...</> : <><Sparkles size={17} /> Generate with AI <ArrowRight size={16} /></>}
          </button>
          <p className="text-xs leading-5 text-slate-400">AI can make mistakes. Verify all details and edit the draft before sending.</p>
        </section>

        <aside className="min-h-[360px] rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div><h2 className="font-semibold">Your result</h2><p className="mt-1 text-xs text-slate-500">{selected.label}</p></div>
            {result && <button type="button" onClick={copyResult} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy"}</button>}
          </div>
          {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          {result ? <><pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-slate-700">{result}</pre><p className="mt-6 border-t border-slate-100 pt-3 text-xs text-slate-400">Generated using {provider || "your configured AI provider"}. Review before sending.</p></> :
            <div className="flex min-h-[280px] flex-col items-center justify-center text-center">
              <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-700"><Sparkles size={22} /></div>
              <p className="text-sm font-semibold text-slate-700">Your draft will appear here</p>
              <p className="mt-2 max-w-xs text-xs leading-5 text-slate-400">Choose an action, add context and generate your first email.</p>
            </div>}
        </aside>
      </form>
    </div>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">{label}</span><input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500" /></label>;
}

function TextArea({ label, value, onChange, placeholder, required = false }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; required?: boolean }) {
  return <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">{label}</span><textarea required={required} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={4} className="w-full resize-y rounded-xl border border-slate-200 px-3 py-3 text-sm leading-6 outline-none transition placeholder:text-slate-400 focus:border-slate-500" /></label>;
}
