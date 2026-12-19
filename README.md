# JobMail

A job-application outreach workspace built with Next.js, TypeScript, Tailwind CSS, React Bits and Neon Postgres.

## Current status

The repository contains a working **email/password authentication foundation** plus the UI foundation:

- Landing page, signup and login screens.
- Server-side signup/login API routes with input validation and bcrypt password hashing.
- Random opaque session tokens; only the SHA-256 token hash is persisted in PostgreSQL. Browser sessions use an HttpOnly, SameSite=Lax cookie.
- Server-side dashboard session guard and logout endpoint.
- Prisma 7 schema for users, auth sessions/accounts, connected mailboxes, resumes, templates, recipients, applications, email threads/messages/attachments and audit logs.
- Neon adapter-based Prisma client and separate pooled/direct connection configuration.
- Database-backed dashboard, application tracking, reply inbox, resume storage, profile and settings routes.
- Gmail OAuth connection, outbound Gmail sending, manual inbox sync and scheduled background inbox sync (requires Google Cloud OAuth credentials and an external cron scheduler).
- Official React Bits source components in `components/reactbits`: `BlurText`, `AnimatedContent`, `Magnet`, and `SpotlightCard`.

**External setup still required:** add your Neon pooled/direct URLs and Google OAuth credentials. Gmail is not connected until a user completes OAuth. Resumes are stored as private PDF bytes in the user's Neon record (5 MB maximum); for larger-scale production, move them to private object storage. Email sending is one recipient per application and requires an explicit Send action. Inbox replies can be synced on demand or by the secured scheduled polling worker. Gmail push notifications and watch renewal are not configured yet.

## Tech stack

- Next.js 16 App Router + React 19
- TypeScript
- Tailwind CSS v4
- Neon Postgres
- Prisma ORM 7.10.1 + `@prisma/adapter-neon`
- `bcryptjs` for password hashing
- React Bits, Motion, GSAP and Lucide React

## Connect your Neon database

1. Create a project in the [Neon Console](https://console.neon.tech/).
2. In Neon, click **Connect** and select your branch, database and role.
3. Copy both connection strings:
   - **Pooled** connection: hostname includes `-pooler`. Use this as `DATABASE_URL` for application requests.
   - **Direct** connection: hostname does not include `-pooler`. Use this as `DIRECT_URL` for Prisma CLI schema operations.
4. Create `.env.local` in the project root using the keys in `.env.example`. Set a random `MAIL_TOKEN_ENCRYPTION_KEY` of at least 32 characters. Paste actual values locally; never commit or share them.
5. Install dependencies and create the tables:

```bash
npm install
npx prisma db push
npx prisma generate
```

The `postinstall` script also runs `prisma generate` after installation. The schema is pushed only when you run `db push`; adding code to GitHub does not create tables in Neon automatically.

## Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploying

Add both `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) to the hosting provider's server environment variables. Redeploy after setting them. Run `npx prisma db push` from a trusted local environment using the direct URL before testing registration.

## Authentication API

- `POST /api/auth/signup` — create an account and start a session.
- `POST /api/auth/login` — verify credentials and start a session.
- `POST /api/auth/logout` — revoke the current session.
- `GET /api/auth/me` — return the current authenticated user.
- `GET /api/dashboard` — real metrics, recent applications, inbox activity and mailbox state.
- `GET|POST /api/applications`; `GET|PATCH|DELETE /api/applications/:id` — application tracking and drafts.
- `GET|POST /api/recipients` — recruiter contacts.
- `GET|POST /api/templates`; `GET|PATCH|DELETE /api/templates/:id` — email templates.
- `GET|POST /api/resumes`; `PATCH|DELETE /api/resumes/:id`; `GET /api/resumes/:id/download` — private PDF upload and download.
- `GET|PATCH /api/profile` and `GET|PATCH /api/settings` — profile and workspace preferences.
- `GET /api/mailboxes`; `GET /api/mailboxes/gmail/connect`; `GET /api/mailboxes/gmail/callback`; `POST /api/mailboxes/gmail/disconnect` — Gmail OAuth lifecycle.
- `POST /api/email/send` — send one reviewed application email through Gmail and persist the message/thread.
- `GET /api/inbox`; `GET /api/inbox/:id`; `POST /api/inbox/sync` — inbox listing, thread detail and manual Gmail reply sync.
- `GET /api/follow-ups`; `POST /api/follow-ups/:id/send` — due follow-up reminders and explicitly confirmed Gmail follow-ups.
- `POST /api/cron/gmail-sync` — secured scheduled Gmail inbox polling for users who enable sync in Settings.
- `GET /api/analytics` — application funnel and conversion metrics.
- `GET /api/applications/:id/activity` — application audit and recruiter email timeline.
- `POST /api/ai/job-match` — AI job match assessment using a saved job description and a user-pasted resume summary.
- `GET /api/health` — application/database health check.

Passwords are hashed with bcrypt. Session cookie is HttpOnly and Secure in production. This first iteration does not include email verification, password reset, or distributed rate limiting; add those before treating authentication as production-hardened.

## Useful database commands

```bash
npm run db:generate
npm run db:push
npm run db:migrate
npm run db:studio
```

Use `db:push` for the initial development setup. Before a production deployment, use reviewed Prisma migrations and back up your database.

## Data model

- **User / Account / Session / VerificationToken** — user profile and authentication data.
- **ConnectedMailbox** — provider, mailbox identity, encrypted OAuth tokens, Gmail sync cursor and watch metadata.
- **Resume** — private PDF bytes and metadata stored server-side in Neon (5 MB maximum in this first iteration).
- **EmailTemplate** — reusable subject and body templates.
- **Recipient** — recruiter/company contact and opt-out state.
- **Application** — job application status and linked recipient, mailbox, resume and template.
- **EmailThread / EmailMessage / EmailAttachment** — provider thread IDs and incoming/outgoing conversation history.
- **AuditLog** — application activity trail.

OAuth access and refresh tokens are encrypted server-side with AES-256-GCM using `MAIL_TOKEN_ENCRYPTION_KEY`; keep this key only in the hosting environment. Never return tokens to the browser.

## Security principles

- Never ask users for their Gmail password.
- Use Google OAuth; keep refresh tokens encrypted and server-side.
- Request only the Gmail scopes needed by the feature.
- Keep resumes private, enforce PDF magic-byte/type and size checks on the server, and serve them only through authenticated owner-checked routes.
- Require explicit user review before each send; apply per-account sending limits and audit logs.
- Do not expose provider tokens or uploaded resume URLs to the browser.
- Keep `.env.local` and production secrets out of Git.

## React Bits

- Official site: https://reactbits.dev/
- Source repository: https://github.com/DavidHDev/react-bits
- Registry configured in `components.json`: `https://reactbits.dev/r/{name}.json`
- Third-party licence terms: see [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

## Licence

This project's original application code is maintained in this repository. React Bits components retain their upstream licence and attribution requirements.


## Troubleshooting Neon

- Open `/api/health` on your app. It reports whether the runtime DATABASE_URL exists, whether its hostname is pooled, whether Neon is reachable, and whether the User/Session tables exist. It never returns connection strings or passwords.
- The Next.js runtime reads `DATABASE_URL`. Set this to the full Neon pooled connection string from the Neon Console Connect dialog (connection pooling enabled; hostname contains `-pooler`).
- Prisma schema commands read `DIRECT_URL`. Set this to the full direct connection string (connection pooling disabled; hostname does not contain `-pooler`).
- If you rotated the Neon database password, update both URLs with the new password. URL-encode reserved password characters such as `@`, `/`, `#`, `?` and `%`.
- After setting local `.env.local` values, restart `npm run dev`. In Vercel/other hosting, set the variables for the correct deployment environment and redeploy.
- To create/update JobMail's tables after confirming the direct URL, run `npx prisma db push` and `npx prisma generate`.


## AI Email Studio

The protected `/dashboard/ai` page provides AI-assisted email composition, follow-ups, recruiter replies, subject-line ideas, rewriting, shortening, grammar correction and draft scoring. The authenticated `POST /api/ai/email` endpoint validates inputs and keeps provider credentials on the server.

Configure at least one provider in your server environment:

- **OpenAI:** `OPENAI_API_KEY` and optional `OPENAI_MODEL`.
- **Google Gemini:** `GEMINI_API_KEY` and optional `GEMINI_MODEL`.
- **OpenAI-compatible gateway:** `AI_BASE_URL`, `AI_API_KEY` and `AI_MODEL`.
- **Provider selection:** `AI_PROVIDER=auto` (prefers configured compatible endpoint, then Gemini, then OpenAI), or explicitly select `openai`, `gemini` or `openai-compatible`.

The AI feature does not send emails. It returns editable drafts; users must review and send through the existing Gmail flow. Do not place API keys in client-side variables such as `NEXT_PUBLIC_*`.

See `FEATURE_ROADMAP.md` for the planned delivery sequence for campaigns, scheduling, inbox intelligence, CRM enhancements and analytics.


## CSV campaigns and scheduling

The protected `/dashboard/campaigns` workspace accepts CSV files with an `Email` column and optional `Name`, `Company`, and `Role` columns. It validates and de-duplicates up to 100 contacts in the browser, then creates a campaign draft or scheduled campaign. Email templates support `{{name}}`, `{{company}}`, and `{{role}}`.

Before using this feature:

1. Apply the Prisma schema update to the database with `npx prisma db push` (using your configured direct Neon URL), then regenerate the Prisma client.
2. Configure `CRON_SECRET` as a long random secret in the server environment.
3. Configure an external scheduler to POST to `/api/cron/campaigns` with the header `Authorization: Bearer YOUR_CRON_SECRET` (for example, once every 5–15 minutes).
6. Keep the Gmail mailbox connected and review your subject/body and contact list before scheduling.

The worker processes due campaigns in small batches and observes the connected mailbox's daily send limit. It excludes contacts marked as opted out or do-not-contact. Pause/resume is available from the campaign workspace. Scheduled delivery depends on the external scheduler being configured; saving a scheduled campaign alone does not run background jobs.

Campaign engagement tracking is optional and must be enabled per campaign. When enabled, JobMail adds a 1×1 open pixel and wraps HTTP(S) links with a first-party redirect to record the first tracked open and first tracked click per recipient. These are **engagement signals, not proof of delivery or human reading**: Gmail image proxying, image blocking, privacy features and security link scanners can distort results. The click endpoint only redirects to HTTP(S) destinations. Tracking tokens are random per campaign recipient; do not treat these metrics as definitive delivery analytics.


## Smart reply management

JobMail includes an authenticated Smart Replies workspace at `/dashboard/replies`. Sync your connected Gmail inbox, open a recruiter conversation, and run on-demand AI analysis to classify the response (interview, assessment, positive, rejection, referral or other), assign a priority, summarize the thread, and prepare a context-grounded reply. The reply remains editable and is only sent after an explicit user action. Replies are sent through Gmail in the existing conversation thread; JobMail does not auto-send AI drafts.

After updating this feature, apply the Prisma schema to your database and regenerate the client:

```bash
npx prisma db push
npx prisma generate
```

AI analysis requires the existing server-side AI provider configuration. Gmail reply sending requires a connected Gmail mailbox with the required send scope. AI classifications and summaries are suggestions and should be verified before acting.


## Follow-up reminders

The protected `/dashboard/follow-ups` workspace lists sent applications that have had no activity for the follow-up interval configured in Settings. Each reminder opens an editable follow-up draft. Sending requires an explicit confirmation, uses the connected Gmail mailbox and existing daily send limit, and is recorded in the application audit history. Recruiters who opted out and applications that have received a reply are excluded. This feature does not send messages in the background.


## CRM, analytics and AI job match

- Open /dashboard/crm for the application pipeline. Delivery status remains controlled by the email send workflow; sent applications cannot be manually marked as sent.
- Open /dashboard/activity/:applicationId from a CRM card to inspect audit events and the linked email conversation timeline.
- Open /dashboard/analytics for application totals, pipeline breakdown, reply rate and interview rate. These are descriptive metrics from records saved in JobMail, not predictions.
- Open /dashboard/ai-match to compare a saved job description with a resume summary you paste into the form. The saved PDF is not automatically extracted or uploaded to an AI provider.

## Scheduled Gmail inbox sync

Set CRON_SECRET to a long random server-side secret and configure an external scheduler to POST to /api/cron/gmail-sync with Authorization: Bearer YOUR_CRON_SECRET. Enable inbox sync in the user's Settings first. The worker processes a bounded number of connected Gmail mailboxes per run and relies on the existing encrypted-token refresh flow. It uses polling; Gmail push notifications and watch renewal are not part of this release. Do not expose the cron secret in client-side code or source control.
