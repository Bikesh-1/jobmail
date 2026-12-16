"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Mail, LockKeyhole, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import BlurText from "@/components/reactbits/BlurText";
import AnimatedContent from "@/components/reactbits/AnimatedContent";
import AuroraBackground from "@/components/reactbits/AuroraBackground";
import GradientText from "@/components/reactbits/GradientText";

export default function LoginPage() {
  const router = useRouter();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice("");
    setBusy(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setNotice(data.error || "Could not log in. Please check your details.");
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
      <div className="relative z-10 max-w-[520px]"><div className="eyebrow text-neutral-400">WELCOME BACK</div><BlurText text="Pick up where your next opportunity begins." className="gradient-heading mt-5 text-6xl font-semibold leading-[1.02] tracking-[-.07em]" effect="focus" delay={90}/><p className="mt-6 max-w-[380px] text-[14px] leading-7 text-neutral-500">Your applications, conversations and follow-ups — together in one calm space.</p></div>
      <div className="text-[11px] text-neutral-400">© 2026 JobMail</div>
    </section>
    <section className="flex items-center justify-center px-6 py-12">
      <AnimatedContent trigger="mount" distance={22} duration={0.7} className="auth-card w-full max-w-[430px]">
        <Link href="/" className="mb-12 inline-flex items-center gap-2 text-xs text-neutral-400 hover:text-black"><ArrowLeft size={14}/> Back to home</Link>
        <div className="mb-8"><div className="eyebrow text-neutral-400">YOUR WORKSPACE AWAITS</div><h1 className="mt-3 text-3xl font-semibold tracking-[-.06em]">Log in to JobMail</h1><p className="mt-2 text-sm text-neutral-500">Enter your details to continue.</p></div>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div><label className="label" htmlFor="email">Email address</label><div className="relative"><Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={16}/><input id="email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" className="input-field pl-10"/></div></div>
          <div><label className="label" htmlFor="password">Password</label><div className="relative"><LockKeyhole className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={16}/><input id="password" name="password" type="password" autoComplete="current-password" minLength={8} maxLength={72} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" className="input-field pl-10"/></div></div>
          <button disabled={busy} className="btn-black w-full py-3.5 disabled:cursor-not-allowed disabled:opacity-60" type="submit">{busy ? "Signing in..." : "Continue"} <ArrowRight size={15}/></button>
          {notice && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs leading-5 text-red-700">{notice}</p>}
        </form>
        <p className="mt-8 text-center text-sm text-neutral-500">New to JobMail? <Link href="/signup" className="font-semibold text-black">Create an account</Link></p>
      </AnimatedContent>
    </section>
  </main>;
}
