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
- Dashboard overview, applications list, reply inbox, resume picker, settings and compose drawer.
- Official React Bits source components in `components/reactbits`: `BlurText`, `AnimatedContent`, `Magnet`, and `SpotlightCard`.

**Not connected yet:** your Neon database credentials/schema deployment, email verification/password reset, Google OAuth, Gmail sending, private file storage and live Gmail reply synchronisation. The dashboard still uses illustrative application data and the compose flow only prepares a local draft preview. It does not send email.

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
4. Create `.env.local` in the project root using the same keys as `.env.example`. Paste the actual values locally; never commit them or share them in chat.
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
- **Resume** — private object-storage key and PDF metadata.
- **EmailTemplate** — reusable subject and body templates.
- **Recipient** — recruiter/company contact and opt-out state.
- **Application** — job application status and linked recipient, mailbox, resume and template.
- **EmailThread / EmailMessage / EmailAttachment** — provider thread IDs and incoming/outgoing conversation history.
- **AuditLog** — application activity trail.

OAuth token values are modelled as encrypted fields. The application must encrypt/decrypt them server-side with a key kept outside the database before the mailbox integration is enabled.

## Security principles

- Never ask users for their Gmail password.
- Use Google OAuth; keep refresh tokens encrypted and server-side.
- Request only the Gmail scopes needed by the feature.
- Keep resumes private and validate file type and size on the server.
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
