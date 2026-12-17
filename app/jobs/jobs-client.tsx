"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, BriefcaseBusiness, ExternalLink, MapPin, Plus, Search, Trash2, X } from "lucide-react";

type Job = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  jobUrl: string | null;
  employmentType: string | null;
  salaryRange: string | null;
  status: "SAVED" | "APPLIED" | "ARCHIVED";
  createdAt: string;
  _count?: { applications: number };
};
type JobResponse = { jobs: Job[]; pagination: { page: number; limit: number; total: number; pages: number } };

const statusLabels: Record<Job["status"], string> = {
  SAVED: "Saved",
  APPLIED: "Applied",
  ARCHIVED: "Archived",
};

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data as T;
}

export default function JobsClient() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "", company: "", location: "", jobUrl: "", employmentType: "", salaryRange: "",
  });

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (query.trim()) params.set("q", query.trim());
      if (status) params.set("status", status);
      const data = await request<JobResponse>("/api/jobs?" + params.toString());
      setJobs(data.jobs);
      setPages(Math.max(1, data.pagination.pages));
      setTotal(data.pagination.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load saved jobs.");
    } finally {
      setLoading(false);
    }
  }, [page, query, status]);

  useEffect(() => { void loadJobs(); }, [loadJobs]);

  async function createJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request("/api/jobs", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          company: form.company,
          location: form.location,
          jobUrl: form.jobUrl,
          employmentType: form.employmentType,
          salaryRange: form.salaryRange,
        }),
      });
      setForm({ title: "", company: "", location: "", jobUrl: "", employmentType: "", salaryRange: "" });
      setShowForm(false);
      setPage(1);
      setNotice("Job saved to your workspace.");
      await loadJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this job.");
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(job: Job, nextStatus: Job["status"]) {
    setError("");
    try {
      await request("/api/jobs/" + job.id, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice("Job status updated.");
      await loadJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update job.");
    }
  }

  async function deleteJob(job: Job) {
    if (!window.confirm("Delete " + job.title + " at " + job.company + "? Linked applications will be kept.")) return;
    setError("");
    try {
      await request("/api/jobs/" + job.id, { method: "DELETE" });
      setNotice("Saved job deleted. Existing applications were kept.");
      await loadJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete job.");
    }
  }

  return (
    <main className="min-h-screen bg-white text-neutral-900">
      <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-700 hover:text-red-600">
            <ArrowLeft size={16} /> Dashboard
          </Link>
          <span className="text-sm font-bold tracking-tight">JOB<span className="text-red-600">MAIL</span></span>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-10">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-red-600">Your opportunities</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Saved jobs</h1>
            <p className="mt-2 text-sm text-neutral-500">Keep interesting roles organised before and after you apply.</p>
          </div>
          <button onClick={() => setShowForm(value => !value)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-600">
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? "Close form" : "Save a job"}
          </button>
        </div>

        {notice && <p role="status" className="mt-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{notice}</p>}
        {error && <p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        {showForm && (
          <form onSubmit={createJob} className="mt-7 rounded-2xl border border-neutral-200 bg-neutral-50 p-5">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-semibold">Add job opportunity</h2>
              <span className="text-xs text-neutral-500">Title and company are required</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {([
                ["title", "Job title *", "e.g. Software Engineer Intern"],
                ["company", "Company *", "e.g. Acme"],
                ["location", "Location", "e.g. Bengaluru / Remote"],
                ["jobUrl", "Job URL", "https://..."],
                ["employmentType", "Employment type", "Internship / Full-time"],
                ["salaryRange", "Salary range", "Optional"],
              ] as const).map(([key, label, placeholder]) => (
                <label key={key} className="block">
                  <span className="mb-2 block text-xs font-semibold text-neutral-700">{label}</span>
                  <input
                    required={key === "title" || key === "company"}
                    type={key === "jobUrl" ? "url" : "text"}
                    value={form[key]}
                    onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))}
                    placeholder={placeholder}
                    maxLength={key === "jobUrl" ? 2048 : 180}
                    className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-3 text-sm outline-none transition placeholder:text-neutral-400 focus:border-red-500 focus:ring-2 focus:ring-red-100"
                  />
                </label>
              ))}
            </div>
            <div className="mt-5 flex justify-end">
              <button disabled={busy} className="rounded-lg bg-neutral-900 px-5 py-3 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-50">
                {busy ? "Saving..." : "Save job"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <label className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="Search title, company or location" className="w-full rounded-lg border border-neutral-200 py-3 pl-9 pr-3 text-sm outline-none focus:border-red-500" />
          </label>
          <select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} className="rounded-lg border border-neutral-200 bg-white px-3 py-3 text-sm outline-none focus:border-red-500">
            <option value="">All statuses</option>
            <option value="SAVED">Saved</option>
            <option value="APPLIED">Applied</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>

        <div className="mt-5 flex items-center justify-between text-xs text-neutral-500">
          <span>{total} {total === 1 ? "opportunity" : "opportunities"}</span>
          <span>Page {page} of {pages}</span>
        </div>

        <div className="mt-3 overflow-hidden rounded-2xl border border-neutral-200">
          {loading ? (
            <div className="p-14 text-center text-sm text-neutral-500">Loading saved jobs...</div>
          ) : jobs.length === 0 ? (
            <div className="p-14 text-center">
              <BriefcaseBusiness className="mx-auto text-neutral-300" size={30} />
              <h2 className="mt-4 font-semibold">No saved jobs yet</h2>
              <p className="mt-2 text-sm text-neutral-500">Save your first opportunity to start building your job pipeline.</p>
              <button onClick={() => setShowForm(true)} className="mt-5 rounded-lg bg-neutral-900 px-4 py-3 text-sm font-semibold text-white hover:bg-red-600">Save your first job</button>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {jobs.map(job => (
                <article key={job.id} className="flex flex-col gap-4 p-5 transition hover:bg-neutral-50 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{job.title}</h2>
                      <span className={"rounded-full px-2.5 py-1 text-[11px] font-semibold " + (job.status === "APPLIED" ? "bg-red-50 text-red-700" : job.status === "ARCHIVED" ? "bg-neutral-100 text-neutral-500" : "bg-neutral-100 text-neutral-700")}>{statusLabels[job.status]}</span>
                    </div>
                    <p className="mt-1 text-sm text-neutral-600">{job.company}</p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                      {job.location && <span className="inline-flex items-center gap-1"><MapPin size={12}/>{job.location}</span>}
                      {job.employmentType && <span>{job.employmentType}</span>}
                      {job.salaryRange && <span>{job.salaryRange}</span>}
                      <span>{job._count?.applications ?? 0} linked applications</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <select aria-label={"Status for " + job.title} value={job.status} onChange={event => void updateStatus(job, event.target.value as Job["status"])} className="rounded-lg border border-neutral-200 bg-white px-2 py-2 text-xs">
                      <option value="SAVED">Saved</option><option value="APPLIED">Applied</option><option value="ARCHIVED">Archived</option>
                    </select>
                    {job.jobUrl && <a href={job.jobUrl} target="_blank" rel="noreferrer" aria-label="Open job listing" className="rounded-lg border border-neutral-200 p-2 text-neutral-600 hover:border-red-300 hover:text-red-600"><ExternalLink size={15}/></a>}
                    <button onClick={() => void deleteJob(job)} aria-label={"Delete " + job.title} className="rounded-lg border border-neutral-200 p-2 text-neutral-500 hover:border-red-300 hover:text-red-600"><Trash2 size={15}/></button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)} className="rounded-lg border border-neutral-200 px-4 py-2 text-sm disabled:opacity-40">Previous</button>
          <button disabled={page >= pages || loading} onClick={() => setPage(value => value + 1)} className="rounded-lg border border-neutral-200 px-4 py-2 text-sm disabled:opacity-40">Next</button>
        </div>
      </section>
    </main>
  );
}
