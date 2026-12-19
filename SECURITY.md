# Production security checklist

JobMail includes baseline response headers, authenticated owner-scoped APIs, encrypted Gmail OAuth tokens, explicit email-send actions and a shared external-cron secret. These controls are a starting point, not a claim of complete production certification.

## Before public rollout

- Configure HTTPS and keep CRON_SECRET, database URLs, OAuth secrets, AI keys and MAIL_TOKEN_ENCRYPTION_KEY only in server-side deployment settings.
- Use a unique random MAIL_TOKEN_ENCRYPTION_KEY of at least 32 characters. Back it up securely; rotating it requires a planned re-encryption or mailbox reconnection procedure.
- Configure an external scheduler for /api/cron/campaigns and /api/cron/gmail-sync. Never invoke cron routes from an untrusted browser.
- Keep Gmail sync opt-in per user. Monitor OAuth refresh failures and provide a reconnect path.
- Add distributed rate limiting and per-user AI usage/cost budgets before opening AI endpoints to high-volume traffic.
- Add automated tests for tenant isolation, authorization, recruiter opt-outs, daily send limits, cron authentication, duplicate sync handling and provider failures.
- Add privacy export/deletion workflows and a documented retention policy for message bodies, resumes and AI prompts.
- Configure error monitoring and structured logs that never contain OAuth tokens, resume contents, full email bodies or secrets.
- Review Google OAuth consent-screen verification and Gmail API quota requirements for the intended audience.
- Use reviewed Prisma migrations and a verified database backup before schema changes in production.

## Current limitations

- Scheduled Gmail sync uses bounded polling, not Gmail push notifications or watch renewal.
- Cron processing is designed for an external scheduler; do not rely on in-process timers in serverless hosting.
- Baseline security headers are configured, but a restrictive Content Security Policy still needs validation against the deployed UI and third-party assets.
- The current process does not provide distributed rate limiting or a durable job queue for every provider operation.
- AI match analysis uses a resume summary pasted by the user; the private PDF is not automatically extracted.
