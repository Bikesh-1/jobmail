"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

type Job = { id: string; title: string; company: string; description: string | null };
type Resume = { id: string; fileName: string; isDefault: boolean };

export default function AiMatchClient() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [jobId, setJobId] = useState("");
  const [resumeId, setResumeId] = useState("");
  const [summary, setSummary] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([
      fetch("/api/jobs?limit=50").then(r => r.json()),
      fetch("/api/resumes").then(r => r.json()),
    ]).then(([jobData, resumeData]) => {
      setJobs(jobData.jobs ?? []); setResumes(resumeData.resumes ?? []);
      setJobId(jobData.jobs?.[0]?.id ?? "");
      setResumeId(resumeData.resumes?.find((r: Resume) => r.isDefault)?.id ?? "");
    }).catch(() => setError("Could not load saved jobs and resumes."));
  }, []);
  async function analyze() {
    setBusy(true); setError(""); setResult("");
    try {
      const response = await fetch("/api/ai/job-match", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobId, resumeId: resumeId || undefined, resumeSummary: summary }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI analysis failed.");
      setResult(data.insights);
    } catch (e) { setError(e instanceof Error ? e.message : "AI analysis failed."); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-[#f7f7f6] px-4 py-8 text-neutral-900 md:px-8"><div className="mx-auto max-w-3xl"><Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-neutral-500"><ArrowLeft size={16}/> Dashboard</Link><div className="mt-7 flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-neutral-900 text-white"><Sparkles size={19}/></span><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-neutral-400">AI insights</p><h1 className="text-3xl font-semibold">Job match analysis</h1></div></div>
    <section className="mt-7 rounded-2xl border border-neutral-200 bg-white p-5"><label className="block text-xs font-medium">Saved job</label><select value={jobId} onChange={e => setJobId(e.target.value)} className="mt-2 w-full rounded-xl border border-neutral-200 bg-white p-3 text-sm">{jobs.map(job => <option key={job.id} value={job.id}>{job.title} · {job.company}</option>)}</select><label className="mt-4 block text-xs font-medium">Resume reference (optional)</label><select value={resumeId} onChange={e => setResumeId(e.target.value)} className="mt-2 w-full rounded-xl border border-neutral-200 bg-white p-3 text-sm"><option value="">No saved file selected</option>{resumes.map(resume => <option key={resume.id} value={resume.id}>{resume.fileName}</option>)}</select><label className="mt-4 block text-xs font-medium">Paste a resume summary or relevant experience</label><textarea value={summary} onChange={e => setSummary(e.target.value)} rows={8} maxLength={12000} placeholder="Paste skills, projects, education and experience relevant to this role. JobMail does not read or upload the saved PDF automatically." className="mt-2 w-full rounded-xl border border-neutral-200 p-3 text-sm outline-none focus:border-neutral-500"/><p className="mt-2 text-xs text-neutral-400">AI uses the pasted summary and saved job description. It does not automatically extract the private resume PDF.</p><button disabled={busy || !jobId || summary.trim().length < 40} onClick={() => void analyze()} className="mt-4 rounded-xl bg-neutral-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-40">{busy ? "Analyzing…" : "Generate match insights"}</button></section>
    {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}{result && <section className="mt-5 whitespace-pre-wrap rounded-2xl border border-neutral-200 bg-white p-5 text-sm leading-7"><h2 className="mb-3 text-base font-semibold">Match insights</h2>{result}</section>}
  </div></main>;
}
