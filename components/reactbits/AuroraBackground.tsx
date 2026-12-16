"use client";

type AuroraBackgroundProps = {
  variant?: "dashboard" | "marketing" | "auth";
};

export default function AuroraBackground({ variant = "dashboard" }: AuroraBackgroundProps) {
  return (
    <div className={"aurora-background aurora-" + variant} aria-hidden="true">
      <span className="aurora-orb aurora-orb-one" />
      <span className="aurora-orb aurora-orb-two" />
      <span className="aurora-orb aurora-orb-three" />
      <span className="aurora-orb aurora-orb-four" />
      <span className="aurora-grid" />
      <span className="aurora-noise" />
    </div>
  );
}
