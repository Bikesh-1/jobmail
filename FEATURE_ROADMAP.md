# JobMail feature roadmap

This roadmap extends the existing Next.js, Prisma, Neon and Gmail foundation without replacing the current application.

## Phase 1 — AI Email Studio (implemented on this branch)
- [x] AI email composition with recruiter, company and role context
- [x] Resume-highlight and job-description personalization inputs
- [x] Tone selection, subject suggestions, rewrite, shorten and grammar actions
- [x] Follow-up and recruiter-reply drafts
- [x] Email quality review
- [x] Server-side provider adapter for OpenAI, Gemini and OpenAI-compatible gateways
- [x] Authenticated endpoint, input limits and explicit human review before sending

## Phase 2 — Campaigns and safer sending
- [x] CSV contact import with validation and preview (up to 100 unique recipients per campaign)
- [x] Campaign creation with per-recipient personalization
- [x] Duplicate and opt-out checks before queueing
- [x] Database-backed queue with per-mailbox daily send limits
- [x] Scheduled sending through a secured external-cron worker endpoint
- [x] Pause and resume campaign controls
- [x] Audit trail and send status for every recipient
- [x] Optional first-party open-pixel and click-redirect tracking for campaign recipients
- [x] Campaign dashboard aggregates unique tracked opens and clicks
- [x] Per-campaign tracking opt-in; APP_URL required

Safety requirements: no unsolicited mass-mail defaults, no hidden sending, explicit campaign confirmation, provider quota awareness, clear opt-out handling and suppression lists. Do not promise delivery or open tracking unless the provider supports it. The current Gmail-based implementation reports approximate client-side engagement signals only; it does not claim delivery, bounce or human-read confirmation.

## Phase 3 — Smart inbox
- [x] On-demand AI classification: interview, assessment, positive reply, rejection, referral or other
- [x] AI summary and priority for recruiter threads
- [x] Search and filter conversations by category
- [x] Suggested replies grounded in the actual thread
- [x] Human-reviewed replies sent inside the existing Gmail thread
- [x] Scheduled background inbox sync with authenticated external-cron polling (Gmail watch/webhook renewal remains a future enhancement)
- [ ] User controls for AI classification and retention

## Phase 4 — Job CRM
- [x] Application Kanban pipeline for draft, ready, sent, replied, interview, offer, rejected and withdrawn
- [x] Recruiter details and communication history on application records
- [x] Application activity timeline from audit events and email messages
- [x] Follow-up due dates and reminders with editable drafts and explicit Gmail send confirmation
- [x] AI job description and resume-summary match insights (user-provided summary; no automatic PDF extraction)
- [ ] Bulk editing and export

## Phase 5 — Analytics and intelligence
- [x] Application analytics dashboard
- [x] Reply and interview conversion rates
- [ ] Performance by role, company, source and template
- [ ] AI writing quality score with explainable suggestions
- [ ] Best-time suggestions based on the user's own send/reply history (only after enough data exists)

## Production readiness before broad rollout
- [x] Add baseline security response headers and remove the framework powered-by header
- [ ] Add distributed rate limiting and AI usage/cost controls
- [ ] Add durable scheduled jobs/worker infrastructure; do not rely on in-process timers
- [ ] Add provider token refresh, OAuth revocation and mailbox health monitoring
- [ ] Add tests for authorization, tenant isolation, opt-out enforcement, queue retries and provider failures
- [ ] Add privacy controls, data export and account deletion
- [ ] Add observability and safe error reporting without logging tokens, resume contents or full email bodies
- [ ] Verify Gmail API quota and Google OAuth verification requirements
