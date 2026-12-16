"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, UserRound, Mail, LockKeyhole, Send } from "lucide-react";
import { useState } from "react";
import BlurText from "@/components/reactbits/BlurText";
import AnimatedContent from "@/components/reactbits/AnimatedContent";

export default function SignupPage() {
  const [name,setName] = useState("");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [notice,setNotice] = useState("");
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice("Your signup form is ready. Account creation will be activated when the database and authentication are configured.");
  }
  return <main className="grid min-h-screen lg:grid-cols-2">
    <section className="relative hidden overflow-hidden bg-[#f7f7f6] p-12 lg:flex lg:flex-col lg:justify-between">
      <Link href="/" className="flex items-center gap-2 text-[17px] font-bold tracking-[-.06em]"><span className="grid size-8 place-items-center rounded-[10px] bg-black text-white"><Send size={15}/></span> jobmail.</Link>
      <div className="relative z-10 max-w-[520px]"><div className="eyebrow text-neutral-400">MAKE YOUR SEARCH COUNT</div><BlurText text="A better way to stay on top of every application." className="mt-5 text-6xl font-semibold leading-[1.02] tracking-[-.07em]" effect="focus" delay={90}/><p className="mt-6 max-w-[380px] text-[14px] leading-7 text-neutral-500">Create your workspace and bring your outreach into focus.</p></div>
      <div className="text-[11px] text-neutral-400">© 2026 JobMail</div>
    </section>
    <section className="flex items-center justify-center px-6 py-12">
      <AnimatedContent trigger="mount" distance={22} duration={0.7} className="w-full max-w-[400px]">
        <Link href="/" className="mb-10 inline-flex items-center gap-2 text-xs text-neutral-400 hover:text-black"><ArrowLeft size={14}/> Back to home</Link>
        <div className="mb-7"><div className="eyebrow text-neutral-400">GET STARTED</div><h1 className="mt-3 text-3xl font-semibold tracking-[-.06em]">Create your account</h1><p className="mt-2 text-sm text-neutral-500">A few details and you’re ready to organise your search.</p></div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><label className="label" htmlFor="name">Full name</label><div className="relative"><UserRound className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={16}/><input id="name" required value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" className="input-field pl-10"/></div></div>
          <div><label className="label" htmlFor="email">Email address</label><div className="relative"><Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={16}/><input id="email" type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" className="input-field pl-10"/></div></div>
          <div><label className="label" htmlFor="password">Password</label><div className="relative"><LockKeyhole className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={16}/><input id="password" type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" className="input-field pl-10"/></div></div>
          <button className="btn-black mt-2 w-full py-3.5" type="submit">Create account <ArrowRight size={15}/></button>
          {notice && <p role="status" className="rounded-xl bg-neutral-100 p-3 text-xs leading-5 text-neutral-600">{notice}</p>}
        </form>
        <p className="mt-7 text-center text-sm text-neutral-500">Already have an account? <Link href="/login" className="font-semibold text-black">Log in</Link></p>
      </AnimatedContent>
    </section>
  </main>;
}
