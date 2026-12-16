import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import DashboardClient from "./dashboard-client";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  let user = null;

  try {
    user = await getCurrentUser();
  } catch {
    redirect("/login");
  }

  if (!user) {
    redirect("/login");
  }

  return (
    <DashboardClient
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
      }}
    />
  );
}
