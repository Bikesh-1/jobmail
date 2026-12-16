"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, UserRound, Mail, LockKeyhole, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import BlurText from "@/components/reactbits/BlurText";
import AnimatedContent from "@/components/reactbits/AnimatedContent";
import AuroraBackground from "@/components/reactbits/AuroraBackground";
import GradientText from "@/components/reactbits/GradientText";

export default function SignupPage() {
  const router = useRouter();
  const [name,setName] = useState("");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice("");
    setBusy(true);

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setNotice(data.error || "Could not create your account. Please try again.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setNotice("Unable to reach JobMail. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page grid min-h-screen lg:grid-cols-2">
    <AuroraBackground variant="auth" />
    <section className="auth-aside relative hidden overflow-hidden p-12 lg:flex lg:flex-col lg:justify-between">
      <Link href="/" className="flex items-center gap-2 text-[17px] font-bold tracking-[-.06em]"><span className="brand-mark grid size-8 place-items-center rounded-[11px] text-white"><Send size={15}/></span> <GradientText>jobmail.</GradientText></Link>
      <div className="relative z-10 max-w-[520px]"><div className="eyebrow text-neutral-400">MAKE YOUR SEARCH COUNT</div><BlurText text="A better way to stay on top of every application." className="gradient-heading mt-5 text-6xl font-semibold leading-[1.02] tracking-[-.07em]" effect="focus" delay={90}/><p className="mt-6 max-w-[380px] text-[14px] leading-7 text-neutral-500">Create your workspace and bring your outreach into focus.</p></div>
      <div className="text-[11px] text-neutral-400">© 2026 JobMail</div>
    </section>
    <section className="flex items-center justify-center px-6 py-12">
      <AnimatedContent trigger="mount" distance={22} duration={0.7} className="auth-card w-full max-w-[430px]">
        <Link href="/" className="mb-10 inline-flex items-center gap-2 text-xs text-neutral-400 hover:text-black"><ArrowLeft size={14}/> Back to home</Link>
        <div className="mb-7"><div className="eyebrow text-neutral-400">GET STARTED</div><h1 className="mt-3 text-3xl font-semibold tracking-[-.06em]">Create your account</h1><p className="mt-2 text-sm text-neutral-500">A few details and you’re ready to organise your search.</p></div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><label className="label" htmlFor="name">Full name</label><div className="relative"><UserRound className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={16}/><input id="name" name="name" autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" className="input-field pl-10"/></div></div>
          <div><label className="label" htmlFor="email">Email address</label><div className="relative"><Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={16}/><input id="email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" className="input-field pl-10"/></div></div>
          <div><label className="label" htmlFor="password">Password</label><div className="relative"><LockKeyhole className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={16}/><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" className="input-field pl-10"/></div><p className="mt-2 text-[10px] text-neutral-400">Use 8–72 characters.</p></div>
          <button disabled={busy} className="btn-black mt-2 w-full py-3.5 disabled:cursor-not-allowed disabled:opacity-60" type="submit">{busy ? "Creating account..." : "Create account"} <ArrowRight size={15}/></button>
          {notice && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs leading-5 text-red-700">{notice}</p>}
        </form>
        <p className="mt-7 text-center text-sm text-neutral-500">Already have an account? <Link href="/login" className="font-semibold text-black">Log in</Link></p>
      </AnimatedContent>
    </section>
  </main>;
}
