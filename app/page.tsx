import Link from "next/link";
import { ArrowRight, Check, Inbox, Mail, Paperclip, Send, Sparkles } from "lucide-react";
import BlurText from "@/components/reactbits/BlurText";
import AnimatedContent from "@/components/reactbits/AnimatedContent";
import Magnet from "@/components/reactbits/Magnet";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import AuroraBackground from "@/components/reactbits/AuroraBackground";
import GradientButton from "@/components/reactbits/GradientButton";
import GradientText from "@/components/reactbits/GradientText";
import GradientBorder from "@/components/reactbits/GradientBorder";

const features = [
  { icon: Mail, title: "One place to send", text: "Keep your application template, resume and recruiter list together." },
  { icon: Inbox, title: "Replies stay in context", text: "See recruiter conversations alongside the application that started them." },
  { icon: Paperclip, title: "Your resume, ready", text: "Keep a selected PDF resume attached to every approved application." },
];

export default function Home() {
  return (
    <main className="landing-page min-h-screen overflow-hidden bg-white">
      <AuroraBackground variant="marketing" />
      <header className="shell flex h-[82px] items-center justify-between border-b border-neutral-100">
        <Link href="/" className="flex items-center gap-2 text-[17px] font-bold tracking-[-.06em]">
          <span className="brand-mark grid size-8 place-items-center rounded-[11px] text-white"><Send size={15} /></span>
          <GradientText>jobmail.</GradientText>
        </Link>
        <nav className="hidden items-center gap-8 text-[13px] text-neutral-500 md:flex">
          <a href="#workflow" className="hover:text-black">How it works</a>
          <a href="#features" className="hover:text-black">Features</a>
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/login" className="hidden text-[13px] font-semibold sm:block">Log in</Link>
          <GradientButton href="/signup">Get started <ArrowRight size={15} /></GradientButton>
        </div>
      </header>

      <section className="shell relative grid min-h-[650px] items-center gap-12 py-20 lg:grid-cols-[1.08fr_.92fr]">
        <div className="absolute -left-28 top-20 size-64 rounded-full bg-neutral-100 blur-3xl" />
        <div className="relative z-10 max-w-[610px]">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-neutral-200 px-3 py-2 text-[11px] font-semibold text-neutral-600">
            <Sparkles size={13} /> YOUR JOB SEARCH, IN ONE WORKSPACE
          </div>
          <BlurText text="Make every application count." animateBy="words" delay={110} stepDuration={0.45} effect="focus" className="hero-gradient max-w-[620px] text-[clamp(48px,7vw,82px)] font-semibold leading-[.99] tracking-[-.075em] gradient-heading" />
          <p className="mt-7 max-w-[480px] text-[16px] leading-7 text-neutral-500">
            Send thoughtful job application emails, keep your resume close, and follow every recruiter reply — without losing the thread.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Magnet padding={35} magnetStrength={3}><GradientButton href="/signup">Create your workspace <ArrowRight size={15} /></GradientButton></Magnet>
            <Link href="/login" className="btn-outline">I already have an account</Link>
          </div>
          <div className="mt-12 flex items-center gap-5 text-[11px] text-neutral-400">
            <span className="flex items-center gap-1.5"><Check size={13} /> Your email, your control</span>
            <span className="flex items-center gap-1.5"><Check size={13} /> No mass-blast by default</span>
          </div>
        </div>

        <AnimatedContent distance={36} duration={0.9} blur={4} threshold={0.1} className="relative z-10">
          <GradientBorder><SpotlightCard theme="light" spotlightColor="#7167ee" intensity={0.18} spotlightSize={280} className="!rounded-[25px] !p-0">
            <div className="overflow-hidden rounded-[26px] border border-neutral-200 bg-white">
              <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
                <div className="flex items-center gap-2 text-[13px] font-semibold"><span className="size-2 rounded-full bg-black" /> Outreach overview</div>
                <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] text-neutral-500">Preview</span>
              </div>
              <div className="grid grid-cols-3 gap-2 p-5">
                {[["24","Sent"],["08","Replies"],["16","Waiting"]].map(([n,l]) => <div key={l} className="rounded-xl bg-neutral-50 p-3"><div className="text-[25px] font-semibold tracking-[-.07em]">{n}</div><div className="mt-1 text-[10px] text-neutral-500">{l}</div></div>)}
              </div>
              <div className="px-5 pb-5">
                <div className="mb-3 flex items-center justify-between"><span className="text-[12px] font-semibold">Recent applications</span><span className="text-[10px] text-neutral-400">View all</span></div>
                {[
                  ["Northstar Labs","Frontend Engineer","Replied","green"],
                  ["Linearbyte","Software Intern","Waiting","yellow"],
                  ["Orbit Systems","Full Stack Developer","Replied","green"],
                ].map(([company,role,status,color]) => <div key={company} className="flex items-center justify-between border-t border-neutral-100 py-3">
                  <div><div className="text-[12px] font-semibold">{company}</div><div className="mt-1 text-[10px] text-neutral-400">{role}</div></div>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] ${color === "green" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>{status}</span>
                </div>)}
              </div>
              <div className="border-t border-neutral-100 bg-neutral-50 px-5 py-4">
                <div className="flex items-center gap-2 text-[11px] text-neutral-500"><span className="grid size-7 place-items-center rounded-full bg-black text-white"><Inbox size={13}/></span> Recruiter replies are linked to each application.</div>
              </div>
            </div>
          </SpotlightCard></GradientBorder>
        </AnimatedContent>
      </section>

      <section id="features" className="border-y border-neutral-100 bg-[#fafaf9] py-20">
        <div className="shell">
          <div className="eyebrow text-neutral-400">LESS ADMIN. MORE MOMENTUM.</div>
          <h2 className="mt-4 max-w-[560px] text-4xl font-semibold leading-tight tracking-[-.06em]">Everything around your outreach, neatly connected.</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {features.map(({icon:Icon,title,text},index) => <AnimatedContent key={title} delay={index*0.08} distance={24} duration={0.65}>
              <SpotlightCard theme="light" spotlightColor="#3dc5b1" intensity={0.16} className="h-full !rounded-2xl !p-6">
                <span className="grid size-10 place-items-center rounded-xl bg-neutral-100"><Icon size={18}/></span>
                <h3 className="mt-6 text-[17px] font-semibold tracking-[-.03em]">{title}</h3>
                <p className="mt-2 text-[13px] leading-6 text-neutral-500">{text}</p>
              </SpotlightCard>
            </AnimatedContent>)}
          </div>
        </div>
      </section>

      <section id="workflow" className="shell flex flex-col items-start justify-between gap-8 py-20 md:flex-row md:items-center">
        <div><div className="eyebrow text-neutral-400">BUILT FOR A FOCUSED SEARCH</div><h2 className="mt-3 text-3xl font-semibold tracking-[-.06em]">Your next opportunity starts with a clear follow-up.</h2><p className="mt-3 max-w-[560px] text-sm leading-6 text-neutral-500">Start with your profile and email template. Review each recipient before sending. Keep every response easy to find.</p></div>
        <GradientButton href="/signup" className="shrink-0">Start with JobMail <ArrowRight size={15}/></GradientButton>
      </section>

      <footer className="border-t border-neutral-100 py-7">
        <div className="shell flex flex-col justify-between gap-2 text-[11px] text-neutral-400 sm:flex-row"><span>© 2026 JobMail. Built for better conversations.</span><span>Built with React Bits components.</span></div>
      </footer>
    </main>
  );
}
