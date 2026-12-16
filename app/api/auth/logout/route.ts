import { NextResponse } from "next/server";
import { destroyCurrentSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST() {
  try {
    await destroyCurrentSession();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("JobMail logout failed:", error);
    return NextResponse.json(
      { error: "Could not end the session. Please try again." },
      { status: 500 }
    );
  }
}
