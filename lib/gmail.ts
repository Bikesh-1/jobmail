import "server-only";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { getPrismaClient } from "@/lib/prisma";

type MailboxTokenRecord = {
  id: string;
  userId: string;
  email: string;
  encryptedAccessToken: string;
  encryptedRefreshToken: string | null;
  accessTokenExpiresAt: Date | null;
};

type Attachment = { fileName: string; mimeType: string; data: Uint8Array };

function wrapBase64(value: string) {
  return value.match(/.{1,76}/g)?.join("\r\n") ?? "";
}

function encodeHeader(value: string) {
  return "=?UTF-8?B?" + Buffer.from(value, "utf8").toString("base64") + "?=";
}

function safeHeader(value: string) {
  if (/[\r\n]/.test(value)) throw new Error("Email headers cannot contain line breaks.");
  return value;
}

export async function getMailboxAccessToken(mailbox: MailboxTokenRecord) {
  const prisma = getPrismaClient();
  const expiresSoon = !mailbox.accessTokenExpiresAt ||
    mailbox.accessTokenExpiresAt.getTime() < Date.now() + 120_000;

  if (!expiresSoon) return decryptSecret(mailbox.encryptedAccessToken);
  if (!mailbox.encryptedRefreshToken) {
    throw new Error("Gmail authorization expired. Disconnect and connect Gmail again.");
  }

  const refreshToken = decryptSecret(mailbox.encryptedRefreshToken);
  const body = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });
  const payload = await response.json() as { access_token?: string; expires_in?: number; error_description?: string };
  if (!response.ok || !payload.access_token) {
    throw new Error(payload.error_description || "Could not refresh Gmail authorization. Reconnect your mailbox.");
  }

  await prisma.connectedMailbox.update({
    where: { id: mailbox.id },
    data: {
      encryptedAccessToken: encryptSecret(payload.access_token),
      accessTokenExpiresAt: new Date(Date.now() + (payload.expires_in ?? 3600) * 1000),
      status: "CONNECTED",
    },
  });
  return payload.access_token;
}

export async function sendGmailMessage(args: {
  accessToken: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachment?: Attachment | null;
  threadId?: string;
  inReplyTo?: string;
}): Promise<{ id: string; threadId: string }> {
  const boundary = "jobmail_" + crypto.randomUUID().replace(/-/g, "");
  const lines = [
    "From: " + safeHeader(args.from),
    "To: " + safeHeader(args.to),
    "Subject: " + encodeHeader(safeHeader(args.subject)),
    "MIME-Version: 1.0",
    ...(args.inReplyTo ? ["In-Reply-To: " + safeHeader(args.inReplyTo), "References: " + safeHeader(args.inReplyTo)] : []),
  ];

  if (args.attachment) {
    lines.push("Content-Type: multipart/mixed; boundary=\"" + boundary + "\"", "");
    lines.push("--" + boundary);
    lines.push("Content-Type: text/plain; charset=UTF-8");
    lines.push("Content-Transfer-Encoding: base64", "");
    lines.push(wrapBase64(Buffer.from(args.text, "utf8").toString("base64")));
    lines.push("--" + boundary);
    lines.push("Content-Type: " + safeHeader(args.attachment.mimeType) + "; name=\"" + safeHeader(args.attachment.fileName) + "\"");
    lines.push("Content-Disposition: attachment; filename=\"" + safeHeader(args.attachment.fileName) + "\"");
    lines.push("Content-Transfer-Encoding: base64", "");
    lines.push(wrapBase64(Buffer.from(args.attachment.data).toString("base64")));
    lines.push("--" + boundary + "--");
  } else if (args.html) {
    lines.push("Content-Type: multipart/alternative; boundary=\"" + boundary + "\"", "");
    lines.push("--" + boundary);
    lines.push("Content-Type: text/plain; charset=UTF-8");
    lines.push("Content-Transfer-Encoding: base64", "");
    lines.push(wrapBase64(Buffer.from(args.text, "utf8").toString("base64")));
    lines.push("--" + boundary);
    lines.push("Content-Type: text/html; charset=UTF-8");
    lines.push("Content-Transfer-Encoding: base64", "");
    lines.push(wrapBase64(Buffer.from(args.html, "utf8").toString("base64")));
    lines.push("--" + boundary + "--");
  } else {
    lines.push("Content-Type: text/plain; charset=UTF-8");
    lines.push("Content-Transfer-Encoding: base64", "");
    lines.push(wrapBase64(Buffer.from(args.text, "utf8").toString("base64")));
  }

  const raw = Buffer.from(lines.join("\r\n"), "utf8").toString("base64url");
  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + args.accessToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw, ...(args.threadId ? { threadId: args.threadId } : {}) }),
    cache: "no-store",
  });
  const result = await response.json() as { id?: string; threadId?: string; error?: { message?: string } };
  if (!response.ok || typeof result.id !== "string" || typeof result.threadId !== "string") {
    throw new Error(result.error?.message || "Gmail could not send this message.");
  }
  return { id: result.id, threadId: result.threadId };
}

function readHeader(headers: Array<{ name?: string; value?: string }> = [], name: string) {
  return headers.find((header) => header.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

function decodePart(data?: string) {
  if (!data) return "";
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

function findBody(part: any, mimeType: string): string {
  if (part?.mimeType === mimeType && part?.body?.data) return decodePart(part.body.data);
  for (const child of part?.parts ?? []) {
    const found = findBody(child, mimeType);
    if (found) return found;
  }
  return "";
}

function parseAddresses(value: string) {
  return value.split(",").map((item) => {
    const angle = item.match(/<([^>]+)>/);
    return (angle?.[1] ?? item).trim().replace(/^["']|["']$/g, "").toLowerCase();
  }).filter(Boolean);
}

function parseSender(value: string) {
  return parseAddresses(value)[0] ?? value.trim().toLowerCase();
}

export async function syncGmailInbox(mailbox: MailboxTokenRecord) {
  const prisma = getPrismaClient();
  const accessToken = await getMailboxAccessToken(mailbox);
  const messageItems: Array<{ id: string; threadId: string }> = [];
  let pageToken: string | undefined;
  for (let page = 0; page < 5; page += 1) {
    const query = new URLSearchParams({ maxResults: "100", q: "in:inbox newer_than:60d" });
    if (pageToken) query.set("pageToken", pageToken);
    const listResponse = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages?" + query.toString(),
      { headers: { Authorization: "Bearer " + accessToken }, cache: "no-store" }
    );
    const listPayload = await listResponse.json() as {
      messages?: Array<{ id: string; threadId: string }>;
      nextPageToken?: string;
      error?: { message?: string };
    };
    if (!listResponse.ok) throw new Error(listPayload.error?.message || "Could not read Gmail inbox.");
    messageItems.push(...(listPayload.messages ?? []));
    pageToken = listPayload.nextPageToken;
    if (!pageToken) break;
  }

  let imported = 0;
  for (const item of messageItems) {
    const exists = await prisma.emailMessage.findUnique({ where: { providerMessageId: item.id }, select: { id: true } });
    if (exists) continue;

    const messageResponse = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/" + encodeURIComponent(item.id) + "?format=full",
      { headers: { Authorization: "Bearer " + accessToken }, cache: "no-store" }
    );
    const message = await messageResponse.json() as any;
    if (!messageResponse.ok || !message.id || !message.threadId) continue;

    const headers = message.payload?.headers ?? [];
    const from = parseSender(readHeader(headers, "From"));
    const toAddresses = parseAddresses(readHeader(headers, "To"));
    const subject = readHeader(headers, "Subject") || "(no subject)";
    const dateHeader = readHeader(headers, "Date");
    const receivedAt = message.internalDate ? new Date(Number(message.internalDate)) :
      (dateHeader ? new Date(dateHeader) : new Date());
    const textBody = findBody(message.payload, "text/plain") || "";
    const htmlBody = findBody(message.payload, "text/html") || "";
    const snippet = String(message.snippet ?? "");
    const unread = (message.labelIds ?? []).includes("UNREAD");

    const thread = await prisma.emailThread.upsert({
      where: { mailboxId_providerThreadId: { mailboxId: mailbox.id, providerThreadId: message.threadId } },
      create: {
        mailboxId: mailbox.id,
        providerThreadId: message.threadId,
        subject,
        snippet,
        lastMessageAt: receivedAt,
        unreadCount: unread ? 1 : 0,
      },
      update: {
        subject,
        snippet,
        lastMessageAt: receivedAt,
        ...(unread ? { unreadCount: { increment: 1 } } : {}),
      },
      select: { id: true, applicationId: true },
    });

    const direction = from === mailbox.email.toLowerCase() ? "OUTBOUND" : "INBOUND";
    await prisma.emailMessage.create({
      data: {
        threadId: thread.id,
        providerMessageId: message.id,
        rfcMessageId: readHeader(headers, "Message-ID") || null,
        direction,
        sendStatus: direction === "OUTBOUND" ? "SENT" : null,
        fromAddress: from,
        toAddresses,
        subject,
        textBody: textBody || null,
        htmlBody: htmlBody || null,
        receivedAt,
        sentAt: direction === "OUTBOUND" ? receivedAt : null,
      },
    });
    imported += 1;

    if (direction === "INBOUND" && thread.applicationId) {
      const application = await prisma.application.findFirst({
        where: { id: thread.applicationId, userId: mailbox.userId },
        select: { id: true, recipientId: true },
      });
      if (application) {
        await prisma.application.update({
          where: { id: application.id },
          data: { status: "REPLIED", lastActivityAt: receivedAt },
        });
        await prisma.recipient.update({
          where: { id: application.recipientId },
          data: { status: "REPLIED" },
        });
        await prisma.auditLog.create({
          data: {
            userId: mailbox.userId,
            applicationId: application.id,
            action: "REPLY_RECEIVED",
            details: { providerMessageId: message.id },
          },
        });
      }
    }
  }

  await prisma.connectedMailbox.update({
    where: { id: mailbox.id },
    data: { lastSyncedAt: new Date(), status: "CONNECTED" },
  });
  return imported;
}
