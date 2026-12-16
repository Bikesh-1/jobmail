# JobMail

A job-application outreach workspace built with Next.js, TypeScript, Tailwind CSS and React Bits.

## Current status

This repository currently contains the **UI foundation / preview**:

- Landing page, login and signup screens.
- Dashboard overview, applications list, reply inbox, resume picker, settings and compose drawer.
- Interactive local recipient list and email template editor.
- Official React Bits source components vendored in `components/reactbits`: `BlurText`, `AnimatedContent`, `Magnet`, and `SpotlightCard`.

**Email sending, account authentication, persistent storage, Gmail OAuth and live reply synchronisation are not connected yet.** The dashboard currently uses illustrative data; the compose flow prepares a local draft preview only. No email is sent by this version.

## Tech stack

- Next.js 16.5.1 App Router + React 19
- TypeScript
- Tailwind CSS v4
- React Bits components (source copied into this repository)
- Motion and GSAP, as required by the installed React Bits components
- Lucide React icons

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## React Bits

The project uses the official React Bits registry and source components.

- Official site: https://reactbits.dev/
- Source repository: https://github.com/DavidHDev/react-bits
- Registry configured in `components.json`: `https://reactbits.dev/r/{name}.json`

The copied components are in `components/reactbits/`. Their upstream component licence and notices apply; see the upstream repository for current terms.

To add another React Bits component, use the shadcn registry, for example:

```bash
npx shadcn@latest add @react-bits/BlurText-TS-TW
```

## Next implementation milestones

1. Add database models (users, connected mailboxes, resumes, templates, recipients, applications and email threads).
2. Implement secure signup/login and session management.
3. Add Google OAuth and Gmail API access using server-side encrypted tokens.
4. Add review-before-send email dispatch, attachment handling, per-account rate limits and audit logs.
5. Sync Gmail replies using Gmail history / push notifications and persist conversation threads.
6. Add production storage for PDF resumes and private file access.

## Security principles

- Never ask users for their Gmail password.
- Use Google OAuth; keep refresh tokens encrypted and server-side.
- Request only the Gmail scopes needed by the feature.
- Keep resumes private and validate file type and size on the server.
- Require explicit user review before each send; do not build unsolicited bulk-email behavior.
- Do not expose provider tokens or uploaded resume URLs to the browser.

## License

This project’s original application code is maintained in this repository. React Bits components retain the upstream licence and attribution requirements.
