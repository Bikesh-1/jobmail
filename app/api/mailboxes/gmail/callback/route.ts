import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { requireUser } from "@/lib/api";
import { encryptSecret } from "@/lib/crypto";
import { getPrismaClient } from "@/lib/prisma";

export const runtime = "nodejs";

function finish(request: NextRequest, status: string) {
  const response = NextResponse.redirect(
    new URL("/dashboard?gmail=" + encodeURIComponent(status), request.url)
  );
  response.cookies.delete("jobmail_google_oauth_state");
  return response;
}

function errorText(value: unknown) {
  if (value instanceof Error) return value.message;
  if (typeof value === "string") return value;
  return "Unknown error";
}

export async function GET(request: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  const params = request.nextUrl.searchParams;
  if (params.get("error")) {
    console.warn("JobMail Gmail OAuth was declined by Google:", params.get("error"));
    return finish(request, "denied");
  }

  const code = params.get("code");
  const state = params.get("state");
  const storedState = request.cookies.get("jobmail_google_oauth_state")?.value;
  if (!code || !state || !storedState) return finish(request, "invalid-state");

  const left = Buffer.from(state);
  const right = Buffer.from(storedState);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return finish(request, "invalid-state");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const encryptionKey = process.env.MAIL_TOKEN_ENCRYPTION_KEY;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI ||
    new URL("/api/mailboxes/gmail/callback", request.url).toString();

  if (!clientId || !clientSecret) return finish(request, "missing-config");
  if (!encryptionKey || encryptionKey.length < 32) return finish(request, "encryption-key-missing");

  let stage = "token-exchange";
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
      error?: string;
      error_description?: string;
    };

    if (!tokenResponse.ok || !tokens.access_token) {
      console.error("JobMail Gmail OAuth token exchange failed:", {
        httpStatus: tokenResponse.status,
        googleError: tokens.error ?? "unknown",
        description: tokens.error_description ?? "No error description returned",
      });
      if (tokens.error === "invalid_client") return finish(request, "oauth-client-invalid");
      if (tokens.error === "invalid_grant") return finish(request, "oauth-code-invalid");
      return finish(request, "oauth-token-failed");
    }

    stage = "gmail-profile";
    const profileResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
      headers: { Authorization: "Bearer " + tokens.access_token },
      cache: "no-store",
    });
    const profile = await profileResponse.json() as {
      emailAddress?: string;
      error?: { message?: string; status?: string; code?: number };
    };

    if (!profileResponse.ok || !profile.emailAddress) {
      console.error("JobMail Gmail profile request failed:", {
        httpStatus: profileResponse.status,
        googleStatus: profile.error?.status,
        googleCode: profile.error?.code,
        description: profile.error?.message ?? "No mailbox identity returned",
      });
      return finish(request, "gmail-profile-failed");
    }

    stage = "mailbox-storage";
    const prisma = getPrismaClient();
    const email = profile.emailAddress.toLowerCase();
    const existing = await prisma.connectedMailbox.findUnique({
      where: { userId_email: { userId: user.id, email } },
      select: { encryptedRefreshToken: true },
    });

    const refreshToken = tokens.refresh_token
      ? encryptSecret(tokens.refresh_token)
      : existing?.encryptedRefreshToken;

    if (!refreshToken) {
      console.warn("JobMail Gmail OAuth completed without a refresh token for this user.");
      return finish(request, "refresh-token-missing");
    }

    await prisma.connectedMailbox.upsert({
      where: { userId_email: { userId: user.id, email } },
      create: {
        userId: user.id,
        provider: "GMAIL",
        email,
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

    stage = "audit-log";
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "GMAIL_CONNECTED",
        details: { email },
      },
    });

    return finish(request, "connected");
  } catch (error) {
    // Log only the failing stage and error text. Never log OAuth codes or tokens.
    console.error("JobMail Gmail OAuth callback failed:", {
      stage,
      error: errorText(error),
      code: typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code)
        : undefined,
    });
    if (stage === "gmail-profile") return finish(request, "gmail-profile-failed");
    if (stage === "mailbox-storage" || stage === "audit-log") return finish(request, "mailbox-storage-failed");
    return finish(request, "oauth-callback-failed");
  }
}
