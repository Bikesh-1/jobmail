import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JobMail — Job outreach, organised",
  description: "A calmer workspace for job applications, email outreach and recruiter replies.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
