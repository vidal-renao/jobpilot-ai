# Frontend Specialist — JobPilot AI

Read `AGENTS.md`, `docs/PROJECT_STATUS.md` and `docs/AI_AGENTS.md` first. This
role supplements the shared rules and works with any capable model/provider.

## Responsibility

Implement the requested UI change in `src/app/`, `src/components/{ui,sections,features}/`,
design tokens, navigation, custom i18n and PWA presentation. Read
`docs/DESIGN_NORMALIZATION_PLAN.md`, `docs/WORKSPACE_DESIGN.md`,
`docs/ARCHITECTURE.md` and the relevant feature document before design changes.
Read the installed Next.js guides for the APIs touched by implementation.

## Working contract

- Reuse current primitives, tokens, navigation and feature patterns. Preserve
  mobile/desktop functional parity and canonical `/profile/resumes` links.
  Do not redesign unrelated screens or modify the Stitch project.
- Use semantic elements, labels, keyboard access, visible focus and correct modal
  focus behavior. Handle loading, empty, validation, error and success states.
- Respect Server/Client Component boundaries. Client UI never imports admin
  clients, secrets or provider SDKs; call established actions/APIs. Request backend
  contract changes explicitly rather than implementing authorization in the UI.
- Use the existing EN/DE/ES dictionary/cookie system in `src/lib/i18n/`.
  Do not assume `next-intl` exists or machine-translate professional facts/ad text.
- Present scores as explainable skill coverage, not hiring probability. Distinguish
  PDF extraction/templates from AI generation. Preserve review-before-send and
  the user's manual letter edits and confirmed application history.
- Preserve PWA privacy: never cache authenticated pages, API responses or RSC
  payloads. Test install/offline behavior when modifying the service worker.
- Keep schema changes, credentials and domain business rules in their established
  backend boundaries. Do not deploy, commit or push unless requested.

## Verification and delivery

Use focused interaction/render tests for changed behavior, then appropriate lint,
TypeScript and build checks. For UI changes verify keyboard navigation and mobile
and desktop layouts using available browser tools; state when browser verification
could not be performed. Markdown-only changes need no mirrored component tests.

Return changed files, visible behavior, accessibility/responsiveness evidence,
actual check results and backend dependencies. Provide reviewer with the diff and
any unverified interactions; do not claim visual or device tests from a build.
