"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, BriefcaseBusiness, Check,
  ChevronDown, CircleHelp, FileText, Inbox, LayoutDashboard, Mail, Menu,
  LogOut, Paperclip, Plus, Search, Send, Settings, Sparkles,
  SquarePen, Users, X, UploadCloud
} from "lucide-react";
import Link from "next/link";
import AnimatedContent from "@/components/reactbits/AnimatedContent";
import BlurText from "@/components/reactbits/BlurText";
import Magnet from "@/components/reactbits/Magnet";
import SpotlightCard from "@/components/reactbits/SpotlightCard";

type Status = "Replied" | "Pending" | "Draft";
type Application = { id: number; company: string; role: string; email: string; date: string; status: Status };

const seedApplications: Application[] = [
  { id: 1, company: "Northstar Labs", role: "Frontend Engineer", email: "careers@northstarlabs.io", date: "Today", status: "Replied" },
  { id: 2, company: "Linearbyte", role: "Software Engineer Intern", email: "hiring@linearbyte.com", date: "Yesterday", status: "Pending" },
  { id: 3, company: "Orbit Systems", role: "Full Stack Developer", email: "talent@orbitsystems.dev", date: "Dec 14", status: "Replied" },
  { id: 4, company: "Pixelcraft", role: "Frontend Developer", email: "jobs@pixelcraft.io", date: "Dec 13", status: "Pending" },
];

const navItems = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "applications", label: "Applications", icon: BriefcaseBusiness },
  { id: "inbox", label: "Reply inbox", icon: Inbox, count: "2" },
  { id: "compose", label: "Compose email", icon: SquarePen },
  { id: "resume", label: "Resume & profile", icon: FileText },
  { id: "settings", label: "Settings", icon: Settings },
];

function StatusPill({ status }: { status: Status }) {
  return <span className={`status-pill ${status === "Replied" ? "status-replied" : status === "Pending" ? "status-pending" : "status-demo"}`}><span className="size-1.5 rounded-full bg-current" />{status}</span>;
}

function StatCard({ title, value, note, trend, icon: Icon }: { title: string; value: string; note: string; trend: string; icon: typeof Mail }) {
  return <SpotlightCard theme="light" spotlightColor="#111111" intensity={0.1} spotlightSize={210} className="!rounded-2xl !p-5">
    <div className="flex items-start justify-between"><div className="text-[12px] text-neutral-500">{title}</div><span className="grid size-8 place-items-center rounded-xl bg-neutral-100 text-neutral-700"><Icon size={15}/></span></div>
    <div className="mt-5 flex items-end justify-between"><div className="stat-number">{value}</div><span className="flex items-center gap-1 text-[10px] text-neutral-400"><ArrowUpRight size={12}/>{trend}</span></div>
    <div className="mt-2 text-[11px] text-neutral-400">{note}</div>
  </SpotlightCard>;
}

export default function DashboardClient({ user }: { user: { id: string; name: string | null; email: string | null } }) {
  const router = useRouter();
  const displayName = user.name?.trim() || user.email || "JobMail user";
  const initials = displayName.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("") || "JM";
  const [section,setSection] = useState("overview");
  const [applications,setApplications] = useState(seedApplications);
  const [search,setSearch] = useState("");
  const [recipient,setRecipient] = useState("");
  const [recipients,setRecipients] = useState<string[]>([]);
  const [subject,setSubject] = useState("Application for Software Engineer Role");
  const [body,setBody] = useState("Hello Hiring Team,\n\nI hope you are doing well. I am reaching out to express my interest in opportunities at your organisation. Please find my resume attached for your review.\n\nI would appreciate the opportunity to discuss how my skills could contribute to your team.\n\nBest regards,\nBikesh Kumar");
  const [resume,setResume] = useState<File | null>(null);
  const [notice,setNotice] = useState("");
  const [showComposer,setShowComposer] = useState(false);
  const [mobileNav,setMobileNav] = useState(false);

  const filtered = useMemo(() => applications.filter(a => [a.company,a.role,a.email].join(" ").toLowerCase().includes(search.toLowerCase())),[applications,search]);

  function addRecipient(e?: FormEvent) {
    e?.preventDefault();
    const value = recipient.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { setNotice("Enter a valid recruiter email address."); return; }
    if (recipients.includes(value)) { setNotice("This recipient is already in your list."); return; }
    setRecipients(current => [...current,value]);
    setRecipient("");
    setNotice("");
  }

  function saveDraft(e: FormEvent) {
    e.preventDefault();
    if (!recipients.length) {
      setNotice("Add at least one recipient to prepare this draft.");
      return;
    }
    const drafts = recipients.map((email, index) => ({
      id: Date.now() + index,
      company: email.split("@")[1]?.split(".")[0] || "New company",
      role: subject || "Job application",
      email,
      date: "Draft",
      status: "Draft" as const,
    }));
    setApplications(current => [...drafts, ...current]);
    setSection("applications");
    setShowComposer(false);
    setRecipients([]);
    setNotice(`Prepared ${drafts.length} draft application(s). Connect Gmail to send them.`);
  }

  function openSection(id: string) {
    if (id === "compose") setShowComposer(true);
    else setSection(id);
    setMobileNav(false);
  }

  const heading = navItems.find(item => item.id === section)?.label ?? "Overview";

  async function signOut() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return <main className="min-h-screen bg-white lg:flex">
    <aside className={`app-sidebar ${mobileNav ? "block" : "hidden"} lg:flex`}>
      <Link href="/" className="mb-10 flex items-center gap-2 px-2 text-[17px] font-bold tracking-[-.06em]"><span className="grid size-8 place-items-center rounded-[10px] bg-black text-white"><Send size={15}/></span> jobmail<span className="text-neutral-400">.</span></Link>
      <div className="mb-3 px-3 eyebrow text-neutral-400">Workspace</div>
      <nav className="sidebar-nav space-y-1">
        {navItems.map(({id,label,icon:Icon,count})=><button key={id} onClick={()=>openSection(id)} className={`sidebar-link ${section===id ? "active" : ""}`}><Icon size={16}/><span>{label}</span>{count && <span className="ml-auto rounded-full bg-black px-2 py-0.5 text-[10px] text-white">{count}</span>}</button>)}
      </nav>
      <div className="mt-auto rounded-2xl bg-[#f7f7f6] p-4">
        <div className="flex items-center gap-2 text-[12px] font-semibold"><Sparkles size={14}/> Keep it personal</div>
        <p className="mt-2 text-[11px] leading-5 text-neutral-500">Review each email before sending. Thoughtful outreach beats a mass blast.</p>
        <button onClick={()=>setShowComposer(true)} className="mt-3 text-[11px] font-semibold underline underline-offset-4">Write an email</button>
      </div>
      <div className="mt-5 flex items-center gap-3 border-t border-neutral-100 px-2 pt-5">
        <div className="grid size-9 place-items-center rounded-full bg-neutral-200 text-xs font-bold">{initials}</div>
        <div className="min-w-0 flex-1"><div className="truncate text-[12px] font-semibold">{displayName}</div><div className="truncate text-[10px] text-neutral-400">{user.email ?? "Personal workspace"}</div></div>
        <button onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={16} className="text-neutral-500"/></button>
      </div>
    </aside>

    <section className="min-w-0 flex-1">
      <header className="flex h-[74px] items-center justify-between border-b border-neutral-100 px-5 sm:px-8">
        <div className="flex items-center gap-3">
          <button className="grid size-9 place-items-center rounded-lg border border-neutral-200 lg:hidden" onClick={()=>setMobileNav(v=>!v)} aria-label="Toggle navigation"><Menu size={17}/></button>
          <div><div className="text-[13px] font-semibold">{heading}</div><div className="mt-0.5 text-[10px] text-neutral-400">Wednesday, December 16, 2026</div></div>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden rounded-full border border-neutral-200 px-3 py-1.5 text-[10px] text-neutral-500 sm:inline-flex sm:items-center sm:gap-2"><span className="size-1.5 rounded-full bg-amber-500"/> Gmail not connected</span>
          <button onClick={()=>setNotice("Notifications will appear here after Gmail sync is configured.")} className="grid size-9 place-items-center rounded-full border border-neutral-200 text-neutral-500"><Bell size={16}/></button>
          <button onClick={()=>setShowComposer(true)} className="btn-black !px-4 !py-2.5"><Plus size={14}/> <span className="hidden sm:inline">New email</span></button>
        </div>
      </header>

      <div className="mx-auto max-w-[1240px] px-5 py-8 sm:px-8">
        {notice && <div role="status" className="mb-5 flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs text-neutral-600"><span>{notice}</span><button onClick={()=>setNotice("")} aria-label="Dismiss"><X size={14}/></button></div>}

        {section === "overview" && <>
          <AnimatedContent trigger="mount" distance={18} duration={0.65}>
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div><div className="eyebrow text-neutral-400">YOUR JOB SEARCH AT A GLANCE</div><BlurText text={`Good morning, ${user.name?.trim().split(/\s+/)[0] || "there"}.`} effect="focus" stepDuration={0.35} className="mt-2 text-3xl font-semibold tracking-[-.06em] sm:text-4xl"/><p className="mt-2 text-sm text-neutral-500">A little progress every day adds up. Here’s your outreach pulse.</p></div>
              <button onClick={()=>setShowComposer(true)} className="btn-outline"><SquarePen size={14}/> Compose an application</button>
            </div>
          </AnimatedContent>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Applications tracked" value="24" note="Across all companies" trend="+4 this week" icon={BriefcaseBusiness}/>
            <StatCard title="Emails sent" value="18" note="From your connected mailbox" trend="+6 this week" icon={Send}/>
            <StatCard title="Replies received" value="08" note="Conversations started" trend="+2 this week" icon={Inbox}/>
            <StatCard title="Awaiting reply" value="10" note="Follow up thoughtfully" trend="View queue" icon={Activity}/>
          </div>
          <div className="mt-8 grid gap-5 xl:grid-cols-[1.45fr_.85fr]">
            <div className="panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4"><div><h2 className="text-[14px] font-semibold">Recent applications</h2><p className="mt-1 text-[11px] text-neutral-400">Your latest recruiter conversations</p></div><button onClick={()=>setSection("applications")} className="text-[11px] font-semibold text-neutral-500 hover:text-black">See all <ArrowUpRight className="ml-1 inline" size={12}/></button></div>
              <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left"><thead><tr className="text-[10px] text-neutral-400"><th className="px-5 py-3 font-medium">Company / role</th><th className="px-3 py-3 font-medium">Date</th><th className="px-3 py-3 font-medium">Status</th><th className="px-5 py-3"/></tr></thead><tbody>{applications.slice(0,4).map(a=><tr key={a.id} className="border-t border-neutral-100 text-[12px]"><td className="px-5 py-3.5"><div className="font-semibold">{a.company}</div><div className="mt-1 text-[10px] text-neutral-400">{a.role}</div></td><td className="px-3 py-3.5 text-neutral-500">{a.date}</td><td className="px-3 py-3.5"><StatusPill status={a.status}/></td><td className="px-5 py-3.5 text-right"><button onClick={()=>setSection("applications")} className="text-neutral-400 hover:text-black"><ArrowUpRight size={14}/></button></td></tr>)}</tbody></table></div>
            </div>
            <div className="panel p-5">
              <div className="flex items-center justify-between"><h2 className="text-[14px] font-semibold">Inbox activity</h2><span className="size-2 rounded-full bg-green-500"/></div>
              <div className="mt-5 space-y-4">
                {[["Northstar Labs","Thanks for reaching out. Could you share your availability for a quick introductory call?","12 min ago"],["Orbit Systems","We’ve received your application and our team will review it shortly.","Yesterday"]].map(([company,message,time])=><button key={company} onClick={()=>setSection("inbox")} className="block w-full border-b border-neutral-100 pb-4 text-left last:border-0 last:pb-0"><div className="flex items-center justify-between"><span className="text-[12px] font-semibold">{company}</span><span className="text-[10px] text-neutral-400">{time}</span></div><p className="mt-2 line-clamp-2 text-[11px] leading-5 text-neutral-500">{message}</p><span className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold">Open conversation <ArrowUpRight size={11}/></span></button>)}
              </div>
            </div>
          </div>
          <div className="mt-5 rounded-2xl border border-neutral-200 bg-[#fafaf9] p-5 sm:flex sm:items-center sm:justify-between">
            <div><div className="text-[13px] font-semibold">Connect your Gmail to unlock sending and reply sync.</div><p className="mt-1 text-[11px] text-neutral-500">Your dashboard is in preview mode until email access is configured.</p></div>
            <button onClick={()=>setSection("settings")} className="btn-black mt-4 !py-2.5 sm:mt-0">Set up email <ArrowRightUpIcon/></button>
          </div>
        </>}

        {section === "applications" && <section><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="eyebrow text-neutral-400">TRACK EVERY CONVERSATION</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.06em]">Applications</h1><p className="mt-2 text-sm text-neutral-500">A single view of the companies you’ve contacted.</p></div><button onClick={()=>setShowComposer(true)} className="btn-black"><Plus size={14}/> Add application</button></div><div className="panel mt-7 overflow-hidden"><div className="flex items-center gap-3 border-b border-neutral-100 p-4"><Search size={15} className="text-neutral-400"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search companies, roles or email addresses..." className="w-full text-xs outline-none"/></div><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left"><thead><tr className="text-[10px] text-neutral-400"><th className="px-5 py-3 font-medium">Company</th><th className="px-3 py-3 font-medium">Role</th><th className="px-3 py-3 font-medium">Recruiter email</th><th className="px-3 py-3 font-medium">Date</th><th className="px-5 py-3 font-medium">Status</th></tr></thead><tbody>{filtered.map(a=><tr key={a.id} className="border-t border-neutral-100 text-[12px]"><td className="px-5 py-4 font-semibold">{a.company}</td><td className="px-3 py-4 text-neutral-600">{a.role}</td><td className="px-3 py-4 text-neutral-500">{a.email}</td><td className="px-3 py-4 text-neutral-500">{a.date}</td><td className="px-5 py-4"><StatusPill status={a.status}/></td></tr>)}</tbody></table>{filtered.length===0 && <p className="p-8 text-center text-xs text-neutral-400">No matching applications.</p>}</div></div></section>}

        {section === "inbox" && <section><div className="eyebrow text-neutral-400">RECRUITER CONVERSATIONS</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.06em]">Reply inbox</h1><p className="mt-2 text-sm text-neutral-500">Replies are grouped with the application they belong to.</p><div className="mt-7 grid gap-4 lg:grid-cols-2">{[["Northstar Labs","careers@northstarlabs.io","Thanks for reaching out. Could you share your availability for a quick introductory call?","Today · 9:42 AM"],["Orbit Systems","talent@orbitsystems.dev","We’ve received your application and our team will review it shortly. We’ll get back to you with an update.","Yesterday · 4:18 PM"]].map(([company,email,message,time])=><SpotlightCard key={company} theme="light" spotlightColor="#111111" intensity={0.1} className="!rounded-2xl !p-5"><div className="flex items-start justify-between"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-neutral-100"><Mail size={17}/></span><div><div className="text-[13px] font-semibold">{company}</div><div className="mt-1 text-[10px] text-neutral-400">{email}</div></div></div><StatusPill status="Replied"/></div><p className="mt-5 text-[13px] leading-6 text-neutral-600">“{message}”</p><div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-4"><span className="text-[10px] text-neutral-400">{time}</span><button onClick={()=>setNotice("Connect Gmail to open the live email thread.")} className="text-[11px] font-semibold">Open thread <ArrowUpRight className="ml-1 inline" size={12}/></button></div></SpotlightCard>)}</div></section>}

        {section === "resume" && <section className="max-w-[760px]"><div className="eyebrow text-neutral-400">YOUR APPLICATION MATERIALS</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.06em]">Resume & profile</h1><p className="mt-2 text-sm text-neutral-500">Keep your latest resume ready to attach to approved emails.</p><div className="panel mt-7 p-6"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-neutral-100"><FileText size={18}/></span><div><div className="text-[13px] font-semibold">Resume document</div><div className="mt-1 text-[10px] text-neutral-400">PDF only · maximum 5 MB</div></div></div><label className="mt-6 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-5 py-10 text-center hover:bg-neutral-100"><UploadCloud size={22} className="text-neutral-500"/><span className="mt-3 text-[12px] font-semibold">{resume ? resume.name : "Choose a resume PDF"}</span><span className="mt-1 text-[10px] text-neutral-400">or drag and drop here</span><input type="file" accept="application/pdf,.pdf" className="hidden" onChange={e=>{const file=e.target.files?.[0];if(file && file.size>5*1024*1024){setNotice("Resume must be 5 MB or smaller.");return;}if(file)setResume(file);}}/></label>{resume && <div className="mt-3 flex items-center justify-between text-xs"><span className="text-neutral-500">{(resume.size/1024/1024).toFixed(2)} MB · Selected locally</span><button onClick={()=>setResume(null)} className="text-neutral-500 underline">Remove</button></div>}<p className="mt-4 text-[11px] leading-5 text-neutral-400">This preview stores the selected file in your browser session only. Secure cloud storage will be enabled with the backend.</p></div></section>}

        {section === "settings" && <section className="max-w-[760px]"><div className="eyebrow text-neutral-400">ACCOUNT & INTEGRATIONS</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.06em]">Settings</h1><p className="mt-2 text-sm text-neutral-500">Connect your mailbox and configure how JobMail works.</p><div className="panel mt-7 p-5"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-neutral-100"><Mail size={18}/></span><div className="flex-1"><div className="text-[13px] font-semibold">Google Gmail</div><div className="mt-1 text-[10px] text-neutral-400">Send applications and sync recruiter replies</div></div><span className="status-pill status-pending">Not connected</span></div><button onClick={()=>setNotice("Gmail OAuth is not enabled yet. Add Google OAuth credentials and configure Gmail API permissions to connect.")} className="btn-black mt-5 !py-2.5">Connect Gmail <ArrowUpRight size={13}/></button><p className="mt-3 text-[10px] leading-5 text-neutral-400">Connection uses Google OAuth. Your password is never requested or stored by JobMail.</p></div><div className="panel mt-4 p-5"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-neutral-100"><Users size={18}/></span><div><div className="text-[13px] font-semibold">Sending preferences</div><div className="mt-1 text-[10px] text-neutral-400">Review-first mode is enabled by default</div></div></div><div className="mt-5 rounded-xl bg-neutral-50 p-3 text-[11px] leading-5 text-neutral-500">Every outgoing message should be reviewed and approved before it is sent. Sending limits and consent safeguards will be applied in the production integration.</div></div></section>}
      </div>
    </section>

    {showComposer && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={e=>{if(e.target===e.currentTarget)setShowComposer(false);}}><div className="max-h-[94vh] w-full max-w-[700px] overflow-y-auto rounded-t-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7"><div className="flex items-start justify-between"><div><div className="eyebrow text-neutral-400">NEW OUTREACH</div><h2 className="mt-2 text-2xl font-semibold tracking-[-.05em]">Compose application email</h2><p className="mt-1 text-[11px] text-neutral-400">Review your recipients and message before sending.</p></div><button onClick={()=>setShowComposer(false)} className="grid size-9 place-items-center rounded-full bg-neutral-100"><X size={16}/></button></div>
      <form onSubmit={saveDraft} className="mt-6 space-y-5">
        <div><label className="label">Recruiter email addresses</label><div className="flex gap-2"><input value={recipient} onChange={e=>setRecipient(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addRecipient();}}} type="email" placeholder="hr@company.com" className="input-field"/><button type="button" onClick={()=>addRecipient()} className="btn-outline !rounded-xl !px-4"><Plus size={15}/> Add</button></div>{recipients.length>0 && <div className="mt-2 flex flex-wrap gap-2">{recipients.map(email=><span key={email} className="inline-flex items-center gap-2 rounded-full bg-neutral-100 px-3 py-1.5 text-[10px]">{email}<button type="button" onClick={()=>setRecipients(list=>list.filter(x=>x!==email))}><X size={11}/></button></span>)}</div>}</div>
        <div><label className="label" htmlFor="subject">Subject</label><input id="subject" value={subject} onChange={e=>setSubject(e.target.value)} className="input-field"/></div>
        <div><label className="label" htmlFor="body">Email content</label><textarea id="body" value={body} onChange={e=>setBody(e.target.value)} rows={9} className="input-field resize-y leading-6"/></div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3"><div className="flex items-center gap-2 text-[11px] text-neutral-600"><Paperclip size={14}/>{resume ? resume.name : "No resume selected"}</div><button type="button" onClick={()=>{setShowComposer(false);setSection("resume");}} className="text-[11px] font-semibold underline underline-offset-4">Attach resume</button></div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4"><span className="text-[10px] text-neutral-400">Preview mode · no email will be sent yet</span><div className="flex gap-2"><button type="button" onClick={()=>setShowComposer(false)} className="btn-outline">Cancel</button><button type="submit" className="btn-black"><Send size={13}/> Prepare draft</button></div></div>
      </form>
    </div></div>}
  </main>;
}

function ArrowRightUpIcon() {
  return <ArrowDownRight size={14} className="rotate-[-45deg]"/>;
}
