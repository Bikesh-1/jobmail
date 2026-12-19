"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, BriefcaseBusiness, Check,
  ChevronDown, CircleHelp, FileText, Inbox, LayoutDashboard, Mail, Menu,
  LogOut, Paperclip, Plus, Search, Send, Settings, Sparkles,
  SquarePen, Users, X, UploadCloud, RefreshCw, Trash2, Download,
  ExternalLink, Clock3, CircleAlert, Save, Loader2, MessageSquareText
} from "lucide-react";
import Link from "next/link";
import AnimatedContent from "@/components/reactbits/AnimatedContent";
import BlurText from "@/components/reactbits/BlurText";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import GradientBorder from "@/components/reactbits/GradientBorder";

type ApplicationStatus =
  | "DRAFT" | "READY" | "SENT" | "REPLIED" | "INTERVIEW"
  | "OFFER" | "REJECTED" | "WITHDRAWN" | "SENDING";
type Application = {
  id: string;
  companySnapshot: string | null;
  jobTitle: string | null;
  recipientEmailSnapshot: string;
  subject: string;
  draftBody: string | null;
  status: ApplicationStatus;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
  recipient: { id: string; email: string; fullName: string | null; company: string | null; roleTitle: string | null };
  resume?: { id: string; fileName: string } | null;
  thread?: { id: string; snippet: string | null; lastMessageAt: string | null } | null;
  job?: { id: string; title: string; company: string; location?: string | null; jobUrl: string | null } | null;
};
type JobOption = { id: string; title: string; company: string; status: "SAVED" | "APPLIED" | "ARCHIVED" };
type Message = {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  fromAddress: string;
  toAddresses: string[];
  subject: string | null;
  textBody: string | null;
  sentAt: string | null;
  receivedAt: string | null;
  createdAt: string;
};
type Thread = {
  id: string;
  subject: string | null;
  snippet: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  application?: { id: string; companySnapshot: string | null; jobTitle: string | null; recipientEmailSnapshot: string } | null;
  messages: Message[];
};
type ResumeRecord = {
  id: string; fileName: string; mimeType: string; sizeBytes: number;
  isDefault: boolean; uploadedAt: string;
};
type Mailbox = {
  id: string; email: string; provider: string; status: string; lastSyncedAt: string | null;
};
type SettingsRecord = {
  followUpDays: number; dailySendLimit: number; reviewBeforeSend: boolean; syncEnabled: boolean;
};
type DashboardData = {
  stats: { applicationsTracked: number; emailsSent: number; repliesReceived: number; awaitingReply: number; sentThisWeek: number; repliesThisWeek: number };
  recentApplications: Application[];
  recentThreads: Thread[];
  mailbox: Mailbox | null;
};

const navItems = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "applications", label: "Applications", icon: BriefcaseBusiness },
  { id: "jobs", label: "Saved jobs", icon: Search },
  { id: "inbox", label: "Reply inbox", icon: Inbox },
  { id: "replies", label: "Smart replies", icon: MessageSquareText },
  { id: "follow-ups", label: "Follow-up reminders", icon: Clock3 },\n  { id: "crm", label: "Job CRM", icon: BriefcaseBusiness },\n  { id: "analytics", label: "Application analytics", icon: Activity },\n  { id: "ai-match", label: "AI job match", icon: Sparkles },
  { id: "compose", label: "Compose email", icon: SquarePen },
  { id: "ai", label: "AI Email Studio", icon: Sparkles },
  { id: "campaigns", label: "Campaigns", icon: Users },
  { id: "resume", label: "Resume & profile", icon: FileText },
  { id: "settings", label: "Settings", icon: Settings },
];

const statusLabels: Record<ApplicationStatus, string> = {
  DRAFT: "Draft", READY: "Ready", SENDING: "Sending", SENT: "Pending", REPLIED: "Replied",
  INTERVIEW: "Interview", OFFER: "Offer", REJECTED: "Rejected", WITHDRAWN: "Withdrawn",
};

function formatDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function relativeDate(value?: string | null) {
  if (!value) return "No activity yet";
  const date = new Date(value);
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes + " min ago";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + " hr ago";
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return days + " days ago";
  return formatDate(value);
}

function StatusPill({ status }: { status: ApplicationStatus }) {
  const css = status === "REPLIED" || status === "OFFER"
    ? "status-replied"
    : status === "SENT" || status === "INTERVIEW"
      ? "status-pending"
      : status === "SENDING"
        ? "status-pending"
        : status === "REJECTED" || status === "WITHDRAWN"
        ? "status-failed" : "status-demo";
  return <span className={"status-pill " + css}><span className="size-1.5 rounded-full bg-current" />{statusLabels[status]}</span>;
}

function StatCard({ title, value, note, trend, icon: Icon }: {
  title: string; value: number; note: string; trend: string; icon: typeof Mail;
}) {
  return <GradientBorder className="h-full"><SpotlightCard theme="light" spotlightColor="#e53945" intensity={0.06} spotlightSize={230} className="h-full !rounded-[17px] !p-5">
    <div className="flex items-start justify-between">
      <div className="text-[12px] text-neutral-500">{title}</div>
      <span className="stat-icon grid size-8 place-items-center rounded-xl"><Icon size={15}/></span>
    </div>
    <div className="mt-5 flex items-end justify-between">
      <div className="stat-number">{value.toString().padStart(2, "0")}</div>
      <span className="flex items-center gap-1 text-[10px] text-neutral-400"><ArrowUpRight size={12}/>{trend}</span>
    </div>
    <div className="mt-2 text-[11px] text-neutral-400">{note}</div>
  </SpotlightCard></GradientBorder>;
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed. Please try again.");
  return data as T;
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return <div className="px-6 py-14 text-center">
    <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-neutral-100 text-neutral-500"><CircleHelp size={19}/></span>
    <h3 className="mt-4 text-sm font-semibold">{title}</h3>
    <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-neutral-500">{text}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>;
}

export default function DashboardClient({ user }: { user: { id: string; name: string | null; email: string | null } }) {
  const router = useRouter();
  const displayName = user.name?.trim() || user.email || "JobMail user";
  const initials = displayName.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("") || "JM";
  const [section, setSection] = useState("overview");
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedThread, setSelectedThread] = useState<Thread | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<Application | null>(null);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [savedJobs, setSavedJobs] = useState<JobOption[]>([]);
  const [mailboxes, setMailboxes] = useState<Mailbox[]>([]);
  const [settings, setSettings] = useState<SettingsRecord>({
    followUpDays: 7, dailySendLimit: 20, reviewBeforeSend: true, syncEnabled: false,
  });
  const [profileName, setProfileName] = useState(user.name ?? "");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [recipients, setRecipients] = useState<string[]>([]);
  const [recipientInput, setRecipientInput] = useState("");
  const [subject, setSubject] = useState("Application for Software Engineer Role");
  const [body, setBody] = useState(
    "Hello Hiring Team,\n\nI hope you are doing well. I am reaching out to express my interest in opportunities at your organisation. Please find my resume attached for your review.\n\nI would appreciate the opportunity to discuss how my skills could contribute to your team.\n\nBest regards,\n" + (user.name || "Your name")
  );
  const [resumeId, setResumeId] = useState("");
  const [jobId, setJobId] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [editingApplicationId, setEditingApplicationId] = useState<string | null>(null);

  const mailbox = dashboard?.mailbox ?? mailboxes.find(item => item.status === "CONNECTED") ?? null;
  const heading = navItems.find(item => item.id === section)?.label ?? "Overview";
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const loadDashboard = useCallback(async () => {
    const data = await api<DashboardData>("/api/dashboard");
    setDashboard(data);
  }, []);

  const loadApplications = useCallback(async () => {
    const data = await api<{ applications: Application[] }>("/api/applications");
    setApplications(data.applications);
  }, []);

  const loadSavedJobs = useCallback(async () => {
    const data = await api<{ jobs: JobOption[] }>("/api/jobs?limit=50");
    setSavedJobs(data.jobs);
  }, []);

  const loadInbox = useCallback(async () => {
    const data = await api<{ threads: Thread[] }>("/api/inbox");
    setThreads(data.threads);
  }, []);

  const loadResumes = useCallback(async () => {
    const data = await api<{ resumes: ResumeRecord[] }>("/api/resumes");
    setResumes(data.resumes);
    setResumeId(current => data.resumes.some(item => item.id === current) ? current : data.resumes.find(item => item.isDefault)?.id || "");
  }, []);

  const loadMailboxSettings = useCallback(async () => {
    const [mailboxData, settingsData] = await Promise.all([
      api<{ mailboxes: Mailbox[] }>("/api/mailboxes"),
      api<{ settings: SettingsRecord }>("/api/settings"),
    ]);
    setMailboxes(mailboxData.mailboxes);
    setSettings(settingsData.settings);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await Promise.all([loadDashboard(), loadApplications(), loadInbox(), loadResumes(), loadSavedJobs(), loadMailboxSettings()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your JobMail workspace.");
    } finally {
      setLoading(false);
    }
  }, [loadDashboard, loadApplications, loadInbox, loadResumes, loadSavedJobs, loadMailboxSettings]);

  useEffect(() => {
    void refreshAll();
    const query = new URLSearchParams(window.location.search);
    const gmailStatus = query.get("gmail");
    if (gmailStatus) {
      const messages: Record<string, string> = {
        connected: "Gmail connected successfully. You can now send reviewed applications and sync replies.",
        "missing-config": "Google OAuth Client ID or Client Secret is missing from the server environment.",
        "encryption-key-missing": "MAIL_TOKEN_ENCRYPTION_KEY is missing or shorter than 32 characters. Add a random 32-byte key to .env.local and restart JobMail.",
        denied: "Google did not approve the Gmail connection. Check that this Google account is listed under Google Auth Platform → Audience → Test users.",
        "invalid-state": "The Gmail connection expired or could not be verified. Start Connect Gmail again.",
        "oauth-client-invalid": "Google rejected the OAuth Client ID/Secret. Copy both values from the same Web application client, update .env.local, and restart JobMail.",
        "oauth-code-invalid": "Google rejected the one-time OAuth code. Check that GOOGLE_REDIRECT_URI exactly matches the Google Console redirect URI, then reconnect.",
        "oauth-token-failed": "Google could not exchange the authorization code. Check Client ID, Client Secret and redirect URI; see the server terminal for the Google error code.",
        "gmail-profile-failed": "Gmail API could not read the connected mailbox. Confirm Gmail API is enabled and the Gmail readonly scope was approved.",
        "refresh-token-missing": "Google did not return a refresh token. Remove JobMail access from your Google Account, then connect Gmail again.",
        "mailbox-storage-failed": "Google login worked, but JobMail could not save the connected mailbox. Check Neon connectivity, schema and server logs.",
        "oauth-callback-failed": "Gmail authorization failed inside JobMail. Check the server terminal for the failing OAuth stage.",
        error: "Gmail connection failed. Check the message and server logs for the exact OAuth stage.",
      };
      setNotice(messages[gmailStatus] || "Gmail connection status: " + gmailStatus);
      window.history.replaceState({}, "", "/dashboard");
    }
  }, [refreshAll]);

  const filteredApplications = useMemo(() => applications.filter(item =>
    [item.companySnapshot, item.jobTitle, item.recipientEmailSnapshot, statusLabels[item.status]]
      .join(" ").toLowerCase().includes(search.toLowerCase())
  ), [applications, search]);

  const filteredThreads = useMemo(() => threads.filter(item =>
    [item.subject, item.snippet, item.application?.companySnapshot, item.messages[0]?.fromAddress]
      .join(" ").toLowerCase().includes(search.toLowerCase())
  ), [threads, search]);

  function openSection(id: string) {
    if (id === "follow-ups") {
      router.push("/dashboard/follow-ups");
      setMobileNav(false);
      return;
    }
    if (id === "crm") { router.push("/dashboard/crm"); setMobileNav(false); return; }\n    if (id === "analytics") { router.push("/dashboard/analytics"); setMobileNav(false); return; }\n    if (id === "ai-match") { router.push("/dashboard/ai-match"); setMobileNav(false); return; }\n    if (id === "replies") {
      router.push("/dashboard/replies");
      setMobileNav(false);
      return;
    }
    if (id === "ai") {
      router.push("/dashboard/ai");
      setMobileNav(false);
      return;
    }
    if (id === "campaigns") {
      router.push("/dashboard/campaigns");
      setMobileNav(false);
      return;
    }
    if (id === "jobs") {
      router.push("/jobs");
      setMobileNav(false);
      return;
    }
    if (id === "compose") setShowComposer(true);
    else {
      setSection(id);
      setSearch("");
      if (id === "inbox" && settings.syncEnabled && mailbox) void syncInbox();
    }
    setMobileNav(false);
  }

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST", body: JSON.stringify({}) });
    } catch {
      // The login redirect still clears the local view if the server session has expired.
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  async function addRecipientEmails(rawValue = recipientInput) {
    const values = rawValue
      .split(/[\s,;]+/)
      .map(value => value.trim().toLowerCase())
      .filter(Boolean);
    if (values.length === 0) return;

    const invalid = values.filter(value => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
    const valid = values.filter(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
    const nextRecipients = Array.from(new Set([...recipients, ...valid]));
    setRecipients(nextRecipients.slice(0, 25));
    setRecipientInput("");

    if (invalid.length) {
      setError("Invalid email address" + (invalid.length > 1 ? "es" : "") + ": " + invalid.join(", "));
    } else if (nextRecipients.length > 25) {
      setError("You can add up to 25 recipients at a time.");
    } else {
      setError("");
    }
  }

  function removeRecipient(email: string) {
    setRecipients(current => current.filter(item => item !== email));
  }

  async function createApplication(sendNow: boolean) {
    const typedEmails = recipientInput
      .split(/[\s,;]+/)
      .map(value => value.trim().toLowerCase())
      .filter(Boolean);
    const allRecipients = Array.from(new Set([...recipients, ...typedEmails]));
    const invalid = allRecipients.filter(value => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));

    if (allRecipients.length === 0 || invalid.length > 0) {
      setError(invalid.length
        ? "Please correct these email addresses: " + invalid.join(", ")
        : "Add at least one recruiter email address.");
      return;
    }
    if (allRecipients.length > 25) {
      setError("You can add up to 25 recipients at a time.");
      return;
    }
    if (editingApplicationId && allRecipients.length !== 1) {
      setError("An existing draft can have one recipient. Create a new email to contact multiple people.");
      return;
    }
    if (!subject.trim() || !body.trim()) {
      setError("Email subject and message are required.");
      return;
    }

    setBusy(sendNow ? "send" : "draft");
    setError("");
    try {
      let savedApplications: Application[];
      if (editingApplicationId) {
        const result = await api<{ application: Application }>("/api/applications/" + editingApplicationId, {
          method: "PATCH",
          body: JSON.stringify({
            recipientEmail: allRecipients[0],
            subject: subject.trim(),
            body: body.trim(),
            resumeId: resumeId || null,
            jobId: jobId || null,
          }),
        });
        savedApplications = [result.application];
      } else {
        const result = await api<{ applications: Application[] }>("/api/applications", {
          method: "POST",
          body: JSON.stringify({
            recipientEmails: allRecipients,
            subject: subject.trim(),
            body: body.trim(),
            resumeId: resumeId || null,
            jobId: jobId || null,
          }),
        });
        savedApplications = result.applications;
      }

      if (sendNow) {
        let sentCount = 0;
        const failures: string[] = [];
        for (const application of savedApplications) {
          try {
            await api("/api/email/send", {
              method: "POST",
              body: JSON.stringify({ applicationId: application.id }),
            });
            sentCount += 1;
          } catch (sendError) {
            failures.push(
              application.recipientEmailSnapshot + ": " +
              (sendError instanceof Error ? sendError.message : "Send failed")
            );
          }
        }
        setNotice("Sent " + sentCount + " of " + savedApplications.length + " email(s). " +
          (failures.length ? "Unsent drafts remain saved so you can retry them." : "All emails were sent successfully."));
        if (failures.length) setError(failures.join("\n"));
      } else {
        setNotice(savedApplications.length + " separate draft(s) saved for " + savedApplications.length + " recipient(s).");
      }

      setShowComposer(false);
      setEditingApplicationId(null);
      setRecipients([]);
      setRecipientInput("");
      await Promise.all([loadDashboard(), loadApplications(), loadInbox()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this application.");
      await Promise.all([loadDashboard(), loadApplications()]);
    } finally {
      setBusy("");
    }
  }

  async function sendSavedApplication(id: string) {
    if (!mailbox) {
      setSelectedApplication(null);
      setSection("settings");
      setNotice("Connect Gmail first, then you can send saved application drafts.");
      return;
    }
    if (!window.confirm("Send this application email to the recruiter now?")) return;

    setBusy("send-" + id);
    setError("");
    try {
      await api("/api/email/send", {
        method: "POST",
        body: JSON.stringify({ applicationId: id }),
      });
      setSelectedApplication(null);
      setNotice("Application email sent successfully through " + mailbox.email + ".");
      await Promise.all([loadDashboard(), loadApplications(), loadInbox()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send this application.");
    } finally {
      setBusy("");
    }
  }

  async function updateApplicationStatus(id: string, status: ApplicationStatus) {
    setBusy("application-" + id);
    try {
      await api("/api/applications/" + id, {
        method: "PATCH", body: JSON.stringify({ status }),
      });
      setNotice("Application status updated.");
      await Promise.all([loadApplications(), loadDashboard()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update application.");
    } finally {
      setBusy("");
    }
  }

  async function deleteApplication(id: string) {
    if (!window.confirm("Delete this application and its saved email history?")) return;
    setBusy("delete-" + id);
    try {
      await api("/api/applications/" + id, { method: "DELETE" });
      setSelectedApplication(null);
      setNotice("Application deleted.");
      await Promise.all([loadApplications(), loadDashboard(), loadInbox()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete application.");
    } finally {
      setBusy("");
    }
  }

  async function openThread(id: string) {
    setBusy("thread");
    setError("");
    try {
      const data = await api<{ thread: Thread }>("/api/inbox/" + id);
      setSelectedThread(data.thread);
      setSection("inbox");
      await loadInbox();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open this conversation.");
    } finally {
      setBusy("");
    }
  }

  async function syncInbox() {
    setBusy("sync");
    setError("");
    try {
      const result = await api<{ imported: number }>("/api/inbox/sync", { method: "POST", body: JSON.stringify({}) });
      setNotice(result.imported + " new email(s) synced from Gmail.");
      await Promise.all([loadInbox(), loadDashboard()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inbox sync failed.");
    } finally {
      setBusy("");
    }
  }

  async function uploadResume(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Capture the form before awaiting: React clears event.currentTarget after the handler yields.
    const formElement = event.currentTarget;
    if (!resumeFile) {
      setError("Choose a PDF resume first.");
      return;
    }
    setBusy("upload");
    setError("");
    try {
      const form = new FormData();
      form.set("file", resumeFile);
      form.set("isDefault", resumes.length === 0 ? "true" : "false");
      await api("/api/resumes", { method: "POST", body: form });
      setResumeFile(null);
      formElement.reset();
      setNotice("Resume uploaded securely to your account.");
      await loadResumes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Resume upload failed.");
    } finally {
      setBusy("");
    }
  }

  async function makeDefaultResume(id: string) {
    setBusy("resume-" + id);
    try {
      await api("/api/resumes/" + id, { method: "PATCH", body: JSON.stringify({ isDefault: true }) });
      await loadResumes();
      setNotice("Default resume updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update default resume.");
    } finally {
      setBusy("");
    }
  }

  async function deleteResume(id: string) {
    if (!window.confirm("Delete this resume?")) return;
    setBusy("resume-delete-" + id);
    try {
      await api("/api/resumes/" + id, { method: "DELETE" });
      await loadResumes();
      setNotice("Resume deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete resume.");
    } finally {
      setBusy("");
    }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("settings");
    try {
      await Promise.all([
        api("/api/profile", { method: "PATCH", body: JSON.stringify({ name: profileName }) }),
        api("/api/settings", { method: "PATCH", body: JSON.stringify(settings) }),
      ]);
      setNotice("Profile and preferences saved.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setBusy("");
    }
  }

  async function disconnectMailbox() {
    if (!window.confirm("Disconnect this Gmail account from JobMail?")) return;
    setBusy("mailbox");
    try {
      await api("/api/mailboxes/gmail/disconnect", { method: "POST", body: JSON.stringify({}) });
      setNotice("Gmail disconnected.");
      await Promise.all([loadMailboxSettings(), loadDashboard()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not disconnect Gmail.");
    } finally {
      setBusy("");
    }
  }

  function startCompose() {
    setError("");
    setEditingApplicationId(null);
    setRecipients([]);
    setRecipientInput("");
    setSubject("Application for Software Engineer Role");
    setBody("Hello Hiring Team,\n\nI hope you are doing well. I am reaching out to express my interest in opportunities at your organisation. Please find my resume attached for your review.\n\nI would appreciate the opportunity to discuss how my skills could contribute to your team.\n\nBest regards,\n" + (user.name || "Your name"));
    setResumeId(resumes.find(item => item.isDefault)?.id || "");
    setShowComposer(true);
  }

  return <main className="jobmail-app-shell min-h-screen bg-white lg:flex">
    <aside className={"app-sidebar " + (mobileNav ? "block" : "hidden") + " lg:flex"}>
      <Link href="/" className="mb-10 flex items-center gap-2 px-2 text-[17px] font-bold tracking-[-.06em]">
        <span className="brand-mark grid size-8 place-items-center rounded-[11px] text-white"><Send size={15}/></span>
        jobmail<span className="text-[#e53945]">.</span>
      </Link>
      <div className="mb-3 px-3 eyebrow text-neutral-400">Workspace</div>
      <nav className="sidebar-nav space-y-1">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => openSection(id)} className={"sidebar-link " + (section === id ? "active" : "")}>
            <Icon size={16}/><span>{label}</span>
            {id === "inbox" && threads.some(item => item.unreadCount > 0) && (
              <span className="ml-auto rounded-full bg-black px-2 py-0.5 text-[10px] text-white">
                {threads.reduce((sum, item) => sum + item.unreadCount, 0)}
              </span>
            )}
          </button>
        ))}
      </nav>
      <div className="workspace-tip mt-auto rounded-2xl p-4">
        <div className="flex items-center gap-2 text-[12px] font-semibold"><Sparkles size={14}/> Keep it personal</div>
        <p className="mt-2 text-[11px] leading-5 text-neutral-500">Review every email before sending. Thoughtful outreach beats a mass blast.</p>
        <button onClick={startCompose} className="mt-3 text-[11px] font-semibold underline underline-offset-4">Write an email</button>
      </div>
      <div className="mt-5 flex items-center gap-3 border-t border-neutral-100 px-2 pt-5">
        <div className="grid size-9 place-items-center rounded-full bg-neutral-200 text-xs font-bold">{initials}</div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12px] font-semibold">{displayName}</div>
          <div className="truncate text-[10px] text-neutral-400">{user.email ?? "Personal workspace"}</div>
        </div>
        <button onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={16} className="text-neutral-500"/></button>
      </div>
    </aside>

    <section className="min-w-0 flex-1">
      <header className="flex min-h-[74px] items-center justify-between border-b border-neutral-100 px-5 py-3 sm:px-8">
        <div className="flex items-center gap-3">
          <button className="grid size-9 place-items-center rounded-lg border border-neutral-200 lg:hidden" onClick={() => setMobileNav(value => !value)} aria-label="Toggle navigation"><Menu size={17}/></button>
          <div><div className="text-[13px] font-semibold">{heading}</div><div className="mt-0.5 text-[10px] text-neutral-400">{today}</div></div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden rounded-full border border-neutral-200 px-3 py-1.5 text-[10px] text-neutral-500 sm:inline-flex sm:items-center sm:gap-2">
            <span className={"size-1.5 rounded-full " + (mailbox ? "bg-red-500" : "bg-neutral-300")}/>
            {mailbox ? mailbox.email : "Gmail not connected"}
          </span>
          <button onClick={() => setNotice("Notifications are generated when new replies are synced from Gmail.")} aria-label="Notifications" className="grid size-9 place-items-center rounded-full border border-neutral-200 text-neutral-500"><Bell size={16}/></button>
          <button onClick={startCompose} className="btn-black !px-4 !py-2.5"><Plus size={14}/> <span className="hidden sm:inline">New email</span></button>
        </div>
      </header>

      <div className="mx-auto max-w-[1240px] px-5 py-8 sm:px-8">
        {loading && <div className="mb-5 flex items-center gap-2 text-xs text-neutral-400"><Loader2 size={14} className="animate-spin"/> Loading your workspace from JobMail...</div>}
        {error && <div role="alert" className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss"><X size={14}/></button></div>}
        {notice && <div role="status" className="mb-5 flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs text-neutral-600"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss"><X size={14}/></button></div>}

        {section === "overview" && <>
          <AnimatedContent trigger="mount" distance={18} duration={0.65}>
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <div className="eyebrow text-neutral-400">YOUR JOB SEARCH AT A GLANCE</div>
                <BlurText text={"Good morning, " + (user.name?.trim().split(/\s+/)[0] || "there") + "."} effect="focus" stepDuration={0.35} className="gradient-heading mt-2 text-3xl font-semibold tracking-[-.06em] sm:text-4xl"/>
                <p className="mt-2 text-sm text-neutral-500">A little progress every day adds up. Here’s your outreach pulse.</p>
              </div>
              <button onClick={startCompose} className="btn-outline"><SquarePen size={14}/> Compose an application</button>
            </div>
          </AnimatedContent>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Applications tracked" value={dashboard?.stats.applicationsTracked ?? 0} note="Across all companies" trend="All time" icon={BriefcaseBusiness}/>
            <StatCard title="Emails sent" value={dashboard?.stats.emailsSent ?? 0} note="From your connected mailbox" trend={(dashboard?.stats.sentThisWeek ?? 0) + " this week"} icon={Send}/>
            <StatCard title="Replies received" value={dashboard?.stats.repliesReceived ?? 0} note="Conversations started" trend={(dashboard?.stats.repliesThisWeek ?? 0) + " this week"} icon={Inbox}/>
            <StatCard title="Awaiting reply" value={dashboard?.stats.awaitingReply ?? 0} note="Follow up thoughtfully" trend="Open queue" icon={Activity}/>
          </div>
          <div className="mt-8 grid gap-5 xl:grid-cols-[1.45fr_.85fr]">
            <div className="panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4">
                <div><h2 className="text-[14px] font-semibold">Recent applications</h2><p className="mt-1 text-[11px] text-neutral-400">Your latest recruiter conversations</p></div>
                <button onClick={() => setSection("applications")} className="text-[11px] font-semibold text-neutral-500 hover:text-black">See all <ArrowUpRight className="ml-1 inline" size={12}/></button>
              </div>
              {dashboard?.recentApplications.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left">
                    <thead><tr className="text-[10px] text-neutral-400"><th className="px-5 py-3 font-medium">Company / role</th><th className="px-3 py-3 font-medium">Date</th><th className="px-3 py-3 font-medium">Status</th><th className="px-5 py-3"/></tr></thead>
                    <tbody>{dashboard.recentApplications.map(item => (
                      <tr key={item.id} className="border-t border-neutral-100 text-[12px]">
                        <td className="px-5 py-3.5"><div className="font-semibold">{item.companySnapshot || item.recipient.company || item.recipient.email}</div><div className="mt-1 text-[10px] text-neutral-400">{item.jobTitle || "Job application"}</div></td>
                        <td className="px-3 py-3.5 text-neutral-500">{formatDate(item.sentAt || item.createdAt)}</td>
                        <td className="px-3 py-3.5"><StatusPill status={item.status}/></td>
                        <td className="px-5 py-3.5 text-right"><button onClick={() => setSelectedApplication(item)} aria-label="View application" className="text-neutral-400 hover:text-black"><ArrowUpRight size={14}/></button></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <EmptyState title="No applications yet" text="Create your first recruiter application. It will be stored here with its status and email history." action={<button onClick={startCompose} className="btn-black">Create application <Plus size={14}/></button>}/>}
            </div>
            <div className="panel p-5">
              <div className="flex items-center justify-between"><h2 className="text-[14px] font-semibold">Inbox activity</h2><span className={"size-2 rounded-full " + (mailbox ? "bg-red-500" : "bg-neutral-300")}/></div>
              {dashboard?.recentThreads.length ? <div className="mt-5 space-y-4">
                {dashboard.recentThreads.map(thread => (
                  <button key={thread.id} onClick={() => void openThread(thread.id)} className="block w-full border-b border-neutral-100 pb-4 text-left last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2"><span className="text-[12px] font-semibold">{thread.application?.companySnapshot || thread.messages[0]?.fromAddress || "Email conversation"}</span><span className="shrink-0 text-[10px] text-neutral-400">{relativeDate(thread.lastMessageAt)}</span></div>
                    <p className="mt-2 line-clamp-2 text-[11px] leading-5 text-neutral-500">{thread.snippet || thread.messages[0]?.textBody || thread.subject || "Open conversation"}</p>
                    <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold">Open conversation <ArrowUpRight size={11}/></span>
                  </button>
                ))}
              </div> : <div className="py-8 text-center"><MessageSquareText size={20} className="mx-auto text-neutral-300"/><p className="mt-3 text-xs text-neutral-500">No recruiter replies synced yet.</p><button onClick={() => setSection("settings")} className="mt-3 text-[11px] font-semibold underline">Set up Gmail</button></div>}
            </div>
          </div>
          {!mailbox && <div className="mt-5 rounded-2xl border border-neutral-200 bg-[#fafaf9] p-5 sm:flex sm:items-center sm:justify-between">
            <div><div className="text-[13px] font-semibold">Connect your Gmail to unlock sending and reply sync.</div><p className="mt-1 text-[11px] text-neutral-500">Your applications and drafts are saved; Gmail sending begins after you connect your mailbox.</p></div>
            <button onClick={() => setSection("settings")} className="btn-black mt-4 !py-2.5 sm:mt-0">Set up email <ArrowDownRight size={14} className="rotate-[-45deg]"/></button>
          </div>}
        </>}

        {section === "applications" && <section>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><div className="eyebrow text-neutral-400">TRACK EVERY CONVERSATION</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.06em]">Applications</h1><p className="mt-2 text-sm text-neutral-500">A single view of the companies you’ve contacted.</p></div>
            <button onClick={startCompose} className="btn-black"><Plus size={14}/> Add application</button>
          </div>
          <div className="panel mt-7 overflow-hidden">
            <div className="flex items-center gap-3 border-b border-neutral-100 p-4"><Search size={15} className="text-neutral-400"/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search companies, roles or email addresses..." className="w-full text-xs outline-none"/></div>
            {filteredApplications.length ? <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead><tr className="text-[10px] text-neutral-400"><th className="px-5 py-3 font-medium">Company</th><th className="px-3 py-3 font-medium">Role</th><th className="px-3 py-3 font-medium">Recruiter email</th><th className="px-3 py-3 font-medium">Date</th><th className="px-3 py-3 font-medium">Status</th><th className="px-5 py-3"/></tr></thead>
                <tbody>{filteredApplications.map(item => (
                  <tr key={item.id} className="border-t border-neutral-100 text-[12px]">
                    <td className="px-5 py-4 font-semibold">{item.companySnapshot || item.recipient.company || "—"}</td>
                    <td className="px-3 py-4 text-neutral-600">{item.jobTitle || "—"}</td>
                    <td className="px-3 py-4 text-neutral-500">{item.recipientEmailSnapshot}</td>
                    <td className="px-3 py-4 text-neutral-500">{formatDate(item.sentAt || item.createdAt)}</td>
                    <td className="px-3 py-4">
                      <select value={item.status} disabled={busy === "application-" + item.id} onChange={event => void updateApplicationStatus(item.id, event.target.value as ApplicationStatus)} className="max-w-32 rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-[10px]">
                        {Object.entries(statusLabels).filter(([value]) => value !== "SENDING" && value !== "SENT" && ((value !== "DRAFT" && value !== "READY") || item.status === "DRAFT" || item.status === "READY")).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </td>
                    <td className="px-5 py-4 text-right"><button onClick={() => setSelectedApplication(item)} className="text-neutral-500 hover:text-black" aria-label="Application details"><ExternalLink size={14}/></button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div> : <EmptyState title="No applications found" text={search ? "Try a different search term." : "Your saved applications will appear here. Nothing is pre-filled with demo data."} action={!search ? <button onClick={startCompose} className="btn-black">Add application <Plus size={14}/></button> : undefined}/>}
          </div>
        </section>}

        {section === "inbox" && <section>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><div className="eyebrow text-neutral-400">RECRUITER CONVERSATIONS</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.06em]">Reply inbox</h1><p className="mt-2 text-sm text-neutral-500">Replies are grouped with the application they belong to.</p></div>
            <button onClick={() => void syncInbox()} disabled={busy === "sync" || !mailbox} className="btn-outline disabled:opacity-40"><RefreshCw size={14} className={busy === "sync" ? "animate-spin" : ""}/> Sync inbox</button>
          </div>
          {!mailbox && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">Connect Gmail in Settings to sync real recruiter replies.</div>}
          <div className="panel mt-7 overflow-hidden">
            <div className="flex items-center gap-3 border-b border-neutral-100 p-4"><Search size={15} className="text-neutral-400"/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search conversations..." className="w-full text-xs outline-none"/></div>
            {filteredThreads.length ? <div className="divide-y divide-neutral-100">
              {filteredThreads.map(thread => <button key={thread.id} onClick={() => void openThread(thread.id)} className="flex w-full items-start gap-4 p-5 text-left transition hover:bg-neutral-50">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-neutral-100"><Mail size={16}/></span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-2"><span className="text-[13px] font-semibold">{thread.application?.companySnapshot || thread.messages[0]?.fromAddress || thread.subject || "Email conversation"}</span><span className="text-[10px] text-neutral-400">{relativeDate(thread.lastMessageAt)}</span></span>
                  <span className="mt-1 block text-[11px] text-neutral-500">{thread.subject || "(no subject)"}</span>
                  <span className="mt-1 block truncate text-[11px] text-neutral-400">{thread.snippet || thread.messages[0]?.textBody || "Open conversation"}</span>
                </span>
                {thread.unreadCount > 0 && <span className="mt-1 size-2 shrink-0 rounded-full bg-black"/>}
              </button>)}
            </div> : <EmptyState title="Your inbox is quiet" text="When you connect Gmail and sync, real recruiter replies will appear here." action={mailbox ? <button onClick={() => void syncInbox()} className="btn-black">Sync Gmail <RefreshCw size={14}/></button> : <button onClick={() => setSection("settings")} className="btn-black">Connect Gmail</button>}/>}
          </div>
        </section>}

        {section === "resume" && <section className="max-w-[820px]">
          <div className="eyebrow text-neutral-400">YOUR APPLICATION MATERIALS</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.06em]">Resume & profile</h1><p className="mt-2 text-sm text-neutral-500">Upload private PDF resumes and choose the one to attach to an application.</p>
          <div className="panel mt-7 p-6">
            <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-neutral-100"><FileText size={18}/></span><div><div className="text-[13px] font-semibold">Upload a resume</div><div className="mt-1 text-[10px] text-neutral-400">PDF only · maximum 5 MB · stored privately in your account</div></div></div>
            <form onSubmit={uploadResume}>
              <label className="mt-6 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-5 py-10 text-center hover:bg-neutral-100">
                <UploadCloud size={22} className="text-neutral-500"/>
                <span className="mt-3 text-[12px] font-semibold">{resumeFile ? resumeFile.name : "Choose a resume PDF"}</span>
                <span className="mt-1 text-[10px] text-neutral-400">Browse your device · PDF · 5 MB max</span>
                <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={event => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (file.size > 5 * 1024 * 1024 || file.type !== "application/pdf") {
                    setError("Choose a PDF file smaller than 5 MB.");
                    return;
                  }
                  setResumeFile(file);
                  setError("");
                }}/>
              </label>
              <div className="mt-4 flex justify-end"><button disabled={!resumeFile || busy === "upload"} className="btn-black disabled:opacity-40">{busy === "upload" ? <Loader2 size={14} className="animate-spin"/> : <UploadCloud size={14}/>} Upload resume</button></div>
            </form>
          </div>
          <div className="panel mt-4 overflow-hidden">
            <div className="border-b border-neutral-100 px-5 py-4"><h2 className="text-[13px] font-semibold">Your resumes</h2></div>
            {resumes.length ? <div className="divide-y divide-neutral-100">
              {resumes.map(item => <div key={item.id} className="flex flex-wrap items-center gap-3 p-4">
                <span className="grid size-9 place-items-center rounded-lg bg-neutral-100"><FileText size={15}/></span>
                <div className="min-w-0 flex-1"><div className="truncate text-[12px] font-semibold">{item.fileName}</div><div className="mt-1 text-[10px] text-neutral-400">{(item.sizeBytes / 1024 / 1024).toFixed(2)} MB · Uploaded {formatDate(item.uploadedAt)}</div></div>
                {item.isDefault && <span className="status-pill status-replied">Default</span>}
                {!item.isDefault && <button onClick={() => void makeDefaultResume(item.id)} className="text-[10px] font-semibold underline">Make default</button>}
                <a href={"/api/resumes/" + item.id + "/download"} className="grid size-8 place-items-center rounded-lg border border-neutral-200" aria-label="Download resume"><Download size={14}/></a>
                <button onClick={() => void deleteResume(item.id)} className="grid size-8 place-items-center rounded-lg border border-neutral-200 text-neutral-500 hover:text-red-600" aria-label="Delete resume"><Trash2 size={14}/></button>
              </div>)}
            </div> : <EmptyState title="No resume uploaded" text="Upload your latest PDF once and attach it to any application email."/>}
          </div>
        </section>}

        {section === "settings" && <section className="max-w-[820px]">
          <div className="eyebrow text-neutral-400">ACCOUNT & INTEGRATIONS</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.06em]">Settings</h1><p className="mt-2 text-sm text-neutral-500">Manage your profile, mailbox and outreach preferences.</p>
          <form onSubmit={saveSettings} className="panel mt-7 p-5">
            <h2 className="text-[13px] font-semibold">Personal profile</h2>
            <label className="label mt-5" htmlFor="profile-name">Your name</label>
            <input id="profile-name" value={profileName} onChange={event => setProfileName(event.target.value)} className="input-field max-w-lg"/>
            <div className="mt-2 text-[11px] text-neutral-400">{user.email}</div>
            <div className="my-6 border-t border-neutral-100"/>
            <h2 className="text-[13px] font-semibold">Sending preferences</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-xs text-neutral-600">Daily email limit
                <select value={settings.dailySendLimit} onChange={event => setSettings(value => ({ ...value, dailySendLimit: Number(event.target.value) }))} className="input-field mt-2">
                  {[5, 10, 20, 30, 50].map(value => <option key={value} value={value}>{value} emails per day</option>)}
                </select>
              </label>
              <label className="text-xs text-neutral-600">Follow-up reminder
                <select value={settings.followUpDays} onChange={event => setSettings(value => ({ ...value, followUpDays: Number(event.target.value) }))} className="input-field mt-2">
                  {[3, 5, 7, 10, 14, 21, 30].map(value => <option key={value} value={value}>{value} days after sending</option>)}
                </select>
              </label>
            </div>
            <label className="mt-4 flex items-center gap-3 text-xs text-neutral-600"><input type="checkbox" checked={settings.reviewBeforeSend} onChange={event => setSettings(value => ({ ...value, reviewBeforeSend: event.target.checked }))} className="size-4 accent-black"/> Review every email before sending</label>
            <label className="mt-3 flex items-center gap-3 text-xs text-neutral-600"><input type="checkbox" checked={settings.syncEnabled} onChange={event => setSettings(value => ({ ...value, syncEnabled: event.target.checked }))} className="size-4 accent-black"/> Enable sync when I open the inbox</label>
            <div className="mt-6 flex justify-end"><button disabled={busy === "settings"} className="btn-black disabled:opacity-40">{busy === "settings" ? <Loader2 size={14} className="animate-spin"/> : <Save size={14}/>} Save settings</button></div>
          </form>
          <div className="panel mt-4 p-5">
            <div className="flex items-center gap-3"><span className="stat-icon grid size-10 place-items-center rounded-xl bg-neutral-100"><Mail size={18}/></span><div className="min-w-0 flex-1"><div className="text-[13px] font-semibold">Google Gmail</div><div className="mt-1 text-[10px] text-neutral-400">Send approved applications and sync recruiter replies</div></div><span className={"status-pill " + (mailbox ? "status-replied" : "status-pending")}>{mailbox ? "Connected" : "Not connected"}</span></div>
            {mailbox ? <><div className="mt-4 rounded-xl bg-neutral-50 p-3 text-xs"><div className="font-semibold">{mailbox.email}</div><div className="mt-1 text-[10px] text-neutral-400">Last synced: {formatDate(mailbox.lastSyncedAt)}</div></div><div className="mt-4 flex flex-wrap gap-2"><button onClick={() => void syncInbox()} disabled={busy === "sync"} className="btn-outline !py-2.5"><RefreshCw size={13}/> Sync inbox</button><button onClick={() => void disconnectMailbox()} disabled={busy === "mailbox"} className="btn-outline !py-2.5">Disconnect Gmail</button></div></> : <><a href="/api/mailboxes/gmail/connect" className="btn-black mt-5">Connect Gmail <ArrowUpRight size={13}/></a><p className="mt-3 text-[10px] leading-5 text-neutral-400">Google OAuth is used. JobMail never asks for your Gmail password. Server-side Google OAuth credentials must be configured by the app owner.</p></>}
          </div>
          <div className="panel mt-4 p-5">
            <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-neutral-100"><ShieldIcon/></span><div><div className="text-[13px] font-semibold">Privacy & security</div><div className="mt-1 text-[10px] text-neutral-400">Your account data stays associated with your user ID.</div></div></div>
            <p className="mt-3 text-[11px] leading-5 text-neutral-500">Resume downloads are authenticated. Gmail tokens are encrypted on the server. Email sending is one recipient at a time and each send is recorded in your application history.</p>
          </div>
        </section>}
      </div>
    </section>

    {showComposer && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget) setShowComposer(false); }}>
      <div className="max-h-[94vh] w-full max-w-[720px] overflow-y-auto rounded-t-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7">
        <div className="flex items-start justify-between"><div><div className="eyebrow text-neutral-400">NEW OUTREACH</div><h2 className="mt-2 text-2xl font-semibold tracking-[-.05em]">Compose application email</h2><p className="mt-1 text-[11px] text-neutral-400">Add multiple recipients. JobMail sends a separate email to each person.</p></div><button onClick={() => setShowComposer(false)} className="grid size-9 place-items-center rounded-full bg-neutral-100"><X size={16}/></button></div>
        {error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
        <form onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void createApplication(false); }} className="mt-6 space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <label className="label mb-0" htmlFor="recruiter-email">Recruiter email addresses</label>
              <span className="text-[10px] text-neutral-400">{recipients.length}/25 added</span>
            </div>
            <div className="rounded-xl border border-neutral-200 p-3 transition focus-within:border-red-300 focus-within:ring-2 focus-within:ring-red-50">
              {recipients.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {recipients.map(email => (
                    <span key={email} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-red-100 bg-red-50 px-2.5 py-1.5 text-[11px] text-neutral-700">
                      <Mail size={12} className="shrink-0 text-red-500"/>
                      <span className="max-w-[250px] truncate">{email}</span>
                      <button type="button" onClick={() => removeRecipient(email)} disabled={busy !== ""} aria-label={"Remove " + email} className="text-neutral-400 hover:text-red-600"><X size={12}/></button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  id="recruiter-email"
                  type="text"
                  inputMode="email"
                  autoComplete="email"
                  value={recipientInput}
                  disabled={busy !== ""}
                  onChange={event => setRecipientInput(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === "Enter" || event.key === "," || event.key === ";") {
                      event.preventDefault();
                      void addRecipientEmails();
                    }
                  }}
                  placeholder="Type an email and press Enter, or paste multiple addresses"
                  className="min-w-0 flex-1 border-0 bg-transparent px-0 py-2 text-sm outline-none focus:ring-0"
                />
                <button type="button" onClick={() => void addRecipientEmails()} disabled={!recipientInput.trim() || busy !== ""} className="btn-outline !px-3 !py-2 text-xs disabled:opacity-40">
                  <Plus size={13}/> Add
                </button>
              </div>
            </div>
            <p className="mt-2 text-[10px] leading-5 text-neutral-400">Add up to 25 addresses. Each person receives a separate email, and every application is tracked individually. You can paste addresses separated by commas, spaces or new lines.</p>
          </div>
          <div>
            <label className="label" htmlFor="application-job">Link a saved job <span className="font-normal text-neutral-400">(optional)</span></label>
            <select id="application-job" value={jobId} onChange={event => setJobId(event.target.value)} className="input-field">
              <option value="">No saved job linked</option>
              {savedJobs.map(job => <option key={job.id} value={job.id}>{job.title} · {job.company}</option>)}
            </select>
            {!savedJobs.length && <p className="mt-1 text-[10px] text-neutral-400">Save a job first to link it to this application.</p>}
          </div>
          <div><label className="label" htmlFor="subject">Subject</label><input required id="subject" value={subject} onChange={event => setSubject(event.target.value)} className="input-field"/></div>
          <div><label className="label" htmlFor="email-body">Email content</label><textarea required id="email-body" value={body} onChange={event => setBody(event.target.value)} rows={9} className="input-field resize-y leading-6"/></div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3">
            <div className="flex min-w-0 items-center gap-2 text-[11px] text-neutral-600"><Paperclip size={14}/><span className="truncate">{resumeId ? resumes.find(item => item.id === resumeId)?.fileName || "Selected resume" : "No resume attached"}</span></div>
            <select value={resumeId} onChange={event => setResumeId(event.target.value)} className="max-w-[190px] rounded-lg border border-neutral-200 bg-white px-2 py-2 text-[10px]"><option value="">No attachment</option>{resumes.map(item => <option key={item.id} value={item.id}>{item.fileName}{item.isDefault ? " (default)" : ""}</option>)}</select>
            <button type="button" onClick={() => { setShowComposer(false); setSection("resume"); }} className="text-[11px] font-semibold underline underline-offset-4">Manage resumes</button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4">
            <span className="max-w-xs text-[10px] leading-4 text-neutral-400">{mailbox ? "Sending through " + mailbox.email + ". Check all details before sending." : "Drafts can be saved now. Connect Gmail in Settings to send."}</span>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setShowComposer(false)} className="btn-outline">Cancel</button>
              <button type="submit" disabled={busy !== ""} className="btn-outline disabled:opacity-40">{busy === "draft" ? <Loader2 size={13} className="animate-spin"/> : <Save size={13}/>} Save draft</button>
              {mailbox ? (
                <button type="button" disabled={busy !== ""} onClick={() => void createApplication(true)} className="btn-black disabled:opacity-40">
                  {busy === "send" ? <Loader2 size={13} className="animate-spin"/> : <Send size={13}/>} Save & send
                </button>
              ) : (
                <button type="button" disabled={busy !== ""} onClick={() => { setShowComposer(false); setSection("settings"); }} className="btn-black disabled:opacity-40">
                  <Mail size={13}/> Connect Gmail to send
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>}

    {selectedApplication && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedApplication(null); }}>
      <div className="max-h-[90vh] w-full max-w-[620px] overflow-y-auto rounded-t-3xl bg-white p-6 sm:rounded-3xl">
        <div className="flex items-start justify-between"><div><div className="eyebrow text-neutral-400">APPLICATION DETAILS</div><h2 className="mt-2 text-xl font-semibold">{selectedApplication.companySnapshot || selectedApplication.recipient.company || "Company not set"}</h2><p className="mt-1 text-xs text-neutral-500">{selectedApplication.jobTitle || "Job application"}</p></div><button onClick={() => setSelectedApplication(null)} className="grid size-8 place-items-center rounded-full bg-neutral-100"><X size={15}/></button></div>
        <div className="mt-5 grid gap-3 rounded-xl bg-neutral-50 p-4 text-xs sm:grid-cols-2"><div><div className="text-[10px] text-neutral-400">Recruiter</div><div className="mt-1 font-medium">{selectedApplication.recipientEmailSnapshot}</div></div><div><div className="text-[10px] text-neutral-400">Status</div><div className="mt-1"><StatusPill status={selectedApplication.status}/></div></div><div><div className="text-[10px] text-neutral-400">Created</div><div className="mt-1">{formatDate(selectedApplication.createdAt)}</div></div><div><div className="text-[10px] text-neutral-400">Sent</div><div className="mt-1">{formatDate(selectedApplication.sentAt)}</div></div></div>
        <div className="mt-5"><div className="text-[11px] font-semibold">Subject</div><p className="mt-1 text-xs text-neutral-600">{selectedApplication.subject}</p></div>
        <div className="mt-4"><div className="text-[11px] font-semibold">Email content</div><p className="mt-2 whitespace-pre-wrap rounded-xl border border-neutral-100 p-4 text-xs leading-6 text-neutral-600">{selectedApplication.draftBody || "No saved message content."}</p></div>
        <div className="mt-5 flex flex-wrap justify-between gap-2">
          <button onClick={() => void deleteApplication(selectedApplication.id)} className="btn-outline !text-red-600"><Trash2 size={13}/> Delete</button>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setSelectedApplication(null)} className="btn-outline">Close</button>
            {selectedApplication.status === "DRAFT" && <button onClick={() => { setSelectedApplication(null); setEditingApplicationId(selectedApplication.id); setRecipients([selectedApplication.recipientEmailSnapshot]); setRecipientInput(""); setSubject(selectedApplication.subject); setBody(selectedApplication.draftBody || ""); setResumeId(selectedApplication.resume?.id || ""); setJobId(selectedApplication.job?.id || ""); setShowComposer(true); }} className="btn-outline"><SquarePen size={13}/> Edit draft</button>}
            {(selectedApplication.status === "DRAFT" || selectedApplication.status === "READY") && (
              <button
                onClick={() => void sendSavedApplication(selectedApplication.id)}
                disabled={busy === "send-" + selectedApplication.id}
                className="btn-black disabled:opacity-40"
              >
                {busy === "send-" + selectedApplication.id ? <Loader2 size={13} className="animate-spin"/> : <Send size={13}/>}
                {mailbox ? "Send application" : "Connect Gmail to send"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>}

    {selectedThread && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedThread(null); }}>
      <div className="flex max-h-[92vh] w-full max-w-[760px] flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl">
        <div className="flex items-start justify-between border-b border-neutral-100 p-5"><div><div className="eyebrow text-neutral-400">EMAIL CONVERSATION</div><h2 className="mt-2 text-lg font-semibold">{selectedThread.subject || "(no subject)"}</h2><p className="mt-1 text-[10px] text-neutral-500">{selectedThread.application?.companySnapshot || selectedThread.messages[0]?.fromAddress || ""}</p></div><button onClick={() => setSelectedThread(null)} className="grid size-8 place-items-center rounded-full bg-neutral-100"><X size={15}/></button></div>
        <div className="space-y-4 overflow-y-auto p-5">
          {selectedThread.messages.map(message => <div key={message.id} className={"rounded-2xl border p-4 " + (message.direction === "OUTBOUND" ? "border-neutral-200 bg-neutral-50" : "border-neutral-100 bg-white")}>
            <div className="flex flex-wrap items-center justify-between gap-2"><div className="text-[11px] font-semibold">{message.direction === "OUTBOUND" ? "You" : message.fromAddress}</div><div className="text-[10px] text-neutral-400">{formatDate(message.sentAt || message.receivedAt || message.createdAt)}</div></div>
            <div className="mt-1 text-[10px] text-neutral-400">{message.direction === "OUTBOUND" ? "To: " + message.toAddresses.join(", ") : "Incoming message"}</div>
            <p className="mt-4 whitespace-pre-wrap text-xs leading-6 text-neutral-700">{message.textBody || "This message has no plain-text body."}</p>
          </div>)}
        </div>
        <div className="border-t border-neutral-100 p-4 text-right"><button onClick={() => setSelectedThread(null)} className="btn-outline">Close conversation</button></div>
      </div>
    </div>}
  </main>;
}

function ShieldIcon() {
  return <CircleAlert size={18}/>;
}
