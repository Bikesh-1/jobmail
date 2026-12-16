import Link from "next/link";
import type { ReactNode } from "react";

type GradientButtonProps = {
  href: string;
  children: ReactNode;
  className?: string;
};

export default function GradientButton({ href, children, className = "" }: GradientButtonProps) {
  return (
    <Link href={href} className={"gradient-button " + className}>
      <span className="gradient-button-shine" aria-hidden="true" />
      <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
    </Link>
  );
}
