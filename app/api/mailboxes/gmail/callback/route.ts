import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { requireUser } from "@/lib/api";
import { encryptSecret } from "@/lib/crypto";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";

function redirectToDashboard(request: NextRequest, status: string) {
  return NextResponse.redirect(new URL("/dashboard?gmail=" + encodeURIComponent(status), request.url));
}

export async function GET(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  const params = request.nextUrl.searchParams;
  if (params.get("error")) return redirectToDashboard(request, "denied");
  const code = params.get("code");
  const state = params.get("state");
  const storedState = request.cookies.get("jobmail_google_oauth_state")?.value;
  if (!code || !state || !storedState) return redirectToDashboard(request, "invalid-state");
  const left = Buffer.from(state);
  const right = Buffer.from(storedState);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return redirectToDashboard(request, "invalid-state");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || new URL("/api/mailboxes/gmail/callback", request.url).toString();
  if (!clientId || !clientSecret) return redirectToDashboard(request, "missing-config");

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    });
    const tokens = await tokenResponse.json() as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error_description?: string;
    };
    if (!tokenResponse.ok || !tokens.access_token) throw new Error(tokens.error_description || "Google token exchange failed.");

    const profileResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
      headers: { Authorization: "Bearer " + tokens.access_token },
      cache: "no-store",
    });
    const profile = await profileResponse.json() as { emailAddress?: string };
    if (!profileResponse.ok || !profile.emailAddress) throw new Error("Could not read Gmail mailbox identity.");

    const prisma = getPrismaClient();
    const existing = await prisma.connectedMailbox.findUnique({
      where: { userId_email: { userId: user.id, email: profile.emailAddress.toLowerCase() } },
      select: { encryptedRefreshToken: true },
    });
    const refreshToken = tokens.refresh_token
      ? encryptSecret(tokens.refresh_token)
      : existing?.encryptedRefreshToken;
    if (!refreshToken) throw new Error("Google did not return a refresh token. Reconnect Gmail and grant offline access.");

    await prisma.connectedMailbox.upsert({
      where: { userId_email: { userId: user.id, email: profile.emailAddress.toLowerCase() } },
      create: {
        userId: user.id,
        provider: "GMAIL",
        email: profile.emailAddress.toLowerCase(),
        displayName: user.name,
        encryptedAccessToken: encryptSecret(tokens.access_token),
        encryptedRefreshToken: refreshToken,
        accessTokenExpiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
        scopes: ["openid", "email", "profile", "gmail.send", "gmail.readonly"],
        status: "CONNECTED",
      },
      update: {
        displayName: user.name,
        encryptedAccessToken: encryptSecret(tokens.access_token),
        encryptedRefreshToken: refreshToken,
        accessTokenExpiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
        status: "CONNECTED",
      },
    });
    await prisma.auditLog.create({ data: { userId: user.id, action: "GMAIL_CONNECTED", details: { email: profile.emailAddress.toLowerCase() } } });
    const response = redirectToDashboard(request, "connected");
    response.cookies.delete("jobmail_google_oauth_state");
    return response;
  } catch {
    const response = redirectToDashboard(request, "error");
    response.cookies.delete("jobmail_google_oauth_state");
    return response;
  }
}
