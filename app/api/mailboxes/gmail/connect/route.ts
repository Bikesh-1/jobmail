import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const encryptionKey = process.env.MAIL_TOKEN_ENCRYPTION_KEY;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI ||
    new URL("/api/mailboxes/gmail/callback", request.url).toString();

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/dashboard?gmail=missing-config", request.url));
  }
  if (!encryptionKey || encryptionKey.length < 32) {
    return NextResponse.redirect(new URL("/dashboard?gmail=encryption-key-missing", request.url));
  }

  const state = randomBytes(32).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: [
      "openid",
      "email",
      "profile",
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/gmail.readonly",
    ].join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString();

  const response = NextResponse.redirect(url);
  response.cookies.set("jobmail_google_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/mailboxes/gmail",
    maxAge: 600,
  });
  return response;
}
