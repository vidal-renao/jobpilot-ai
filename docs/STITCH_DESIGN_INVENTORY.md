# JobPilot AI — Stitch Design Inventory

> Read-only audit of the **JobPilot AI Dashboard** Stitch project (`projects/4599628015666482323`).
> Source: 22 generated HTML screens (Tailwind CDN + inline design tokens), inspected directly — no Stitch data was modified.
> No application code was generated from this audit. This is a planning artifact only.
> **Re-verified 2026-08-19**: screen count and titles reconfirmed via `list_screens` (still 22 screens, 2 device targets). Spot-checked HTML content on 4 screens (Dashboard, Add Job, Apply — Cover Letter, Apply — Review & Submit) to check whether §6 findings still hold — see §6.1/§6.2/§6.7 for updated evidence. The project has been edited since the original audit; some specific instances changed, but every systemic issue (branding drift, no canonical sidebar, inconsistent stepper) is still present.

---

## 1. All Screens

22 screens across 2 device targets (Desktop 2560px canvas / Mobile 780px canvas). Stitch generated **separate desktop and mobile files**, not one responsive page — see [§4](#4-responsive-patterns).

| # | Screen | Desktop | Mobile | Flow |
|---|---|---|---|---|
| 1 | Dashboard | ✅ | ✅ | Home |
| 2 | Jobs (list / discovery) | ✅ | ✅ | Jobs |
| 3 | Add Job (manual/URL, slide-over panel) | ✅ | — | Jobs |
| 4 | Job Match Details | ✅ | ✅ | Jobs |
| 5 | Apply — Select Profile | ✅ | — (only inside combined "Apply Workflow" mobile screen) | Apply wizard step 1 |
| 6 | Apply — Prepare CV | ✅ | — | Apply wizard step 2 |
| 7 | Apply — Cover Letter | ✅ | — | Apply wizard step 3 |
| 8 | Apply — Review & Submit | ✅ | — | Apply wizard step 4 |
| 9 | Apply Workflow (Mobile, condensed) | — | ✅ | Apply wizard (mobile) |
| 10 | Applications Tracker | ✅ | ✅ | Applications |
| 11 | Application Detail | ✅ | — | Applications |
| 12 | Documents (library) | ✅ | ✅ | Documents |
| 13 | Professional Profile Editor | ✅ | — | Profile |
| 14 | Profile Editor (Mobile, different layout than #13) | — | ✅ | Profile |
| 15 | Edit Personal Information | ✅ | — | Profile |
| 16 | Personal Information (Mobile) | — | ✅ | Profile |
| 17 | Work Experience | ✅ | ✅ | Profile |

**Flows covered:** Dashboard → Jobs discovery → Job match detail → 4-step apply wizard → Applications tracker → Application detail → Documents library → Profile editor (personal info, work experience, professional profile).

**Flows NOT covered by any screen:** login/signup/onboarding, settings, notifications center, billing/plan, search results, 404/error page, help/support.

---

## 2. Reusable Components (as designed)

Identified from repeated markup patterns across screens. None of these exist as an actual shared partial in Stitch — each screen re-authors the full class list, so "reusable" below means *visually reusable*, not *technically shared* (see [§6](#6-inconsistencies)).

| Component | Pattern | Notes |
|---|---|---|
| **Sidebar nav** | Fixed/sticky 280px rail, icon + label, `material-symbols-outlined` icons, active item pill-highlighted | Present on every desktop screen; **content differs per screen** (§6) |
| **Top bar** | Search input + notification bell (with unread dot) + settings icon + avatar | Bell dot uses `bg-error`; avatar is a 32–40px circular image |
| **Status badge / pill** | `rounded-full` chip: colored dot (`w-1.5 h-1.5 rounded-full`) + `label-caps` text, color mapped to status (secondary=in progress, tertiary=success/green, error=rejected, surface-variant=neutral/draft) | Used in Applications Tracker table, Application Detail, Job cards |
| **Match Score chip** | Pill badge showing `%` match, green (tertiary) tokens for high match | Core "AI" visual signature of the product |
| **AI Action button** | Blue (`secondary`) filled button, `smart_toy`/`auto_awesome` icon, used for "Generate," "Analyze," "AI Suggest" actions | Visually distinct from generic primary/secondary buttons |
| **Card (bento-style)** | White surface, 1px `outline-variant` border, `rounded-lg`/`rounded-xl`, soft shadow on hover | Used for job cards, profile cards, document cards |
| **Job card** | Company logo/icon, title, location, match score chip, tags row, CTA button | Appears in Jobs list and Apply — Select Profile |
| **Document thumbnail card** | `aspect-[1/1.4]` preview tile + filename + type icon + actions menu | Documents library only |
| **Stepper (wizard progress)** | Horizontal step row with icon circles + `label-caps` labels, current step highlighted | Only on Apply wizard screens — **inconsistent step count/labels**, see §6 |
| **Form input** | Bordered input, `focus:ring` + `focus:border-secondary`, label above field | At least 3 different visual variants in use (see §6) |
| **Modal / slide-over panel** | Right-side drawer (`fixed right-0`, `translate-x-0`, shadow), used for "Add Job" | Only one screen demonstrates this pattern |
| **Table row (data table)** | `py-md px-md` cells, hover row highlight, status pill in last column | Applications Tracker desktop only |
| **Empty state** | Dashed border container, centered icon + heading + body + CTA | Exists in **exactly one screen**, and is HTML-commented-out (not live) |
| **Section header** | `headline-md` bold title + `body-md` muted description | Repeated at top of most detail/editor screens |

---

## 3. Design System

Pulled from the Stitch `designTheme.designMd` (Material-3-derived token system, "JobPilot AI Design System").

### Brand direction
- **Style**: "Modern Corporate" / International Typographic Style — restrained palette, rigorous grid, "quiet intelligence" over decorative AI tropes.
- **Audience**: enterprise recruiters / high-level professionals.
- **Mode**: Light-first (`background: #f8f9ff`), with a `dark:` variant present in some (not all) screens' class lists.

### Color tokens (Material 3 naming)
- **Primary**: `#000000` (near-black, used for headings/nav grounding — note: actual "Deep Slate" described in designMd text as `#0F172A` doesn't match the literal `#000000` token — see §6)
- **Secondary ("AI Blue")**: `#0058be` / container `#2170e4` — used for interactive states, AI actions, links, focus rings
- **Tertiary ("Success Green")**: token is `#000000` in the theme's literal color map but used semantically as green via `tertiary-fixed` (`#6ffbbe`) / `on-tertiary-container` (`#009668`) — reserved for match scores, positive states
- **Error**: `#ba1a1a` / container `#ffdad6`
- Full Material 3 surface scale present: `surface`, `surface-dim/bright`, `surface-container` (lowest → highest), `on-surface`, `outline`, `outline-variant`, plus `-fixed`/`-fixed-dim` variants for both light/dark stability.

### Typography
- **Geist** — headlines, labels, nav (`display` 48/56, `headline-lg` 32/40, `headline-md` 24/32, `label-caps` 12/16 uppercase-tracked)
- **Inter** — body copy (`body-lg` 18/28, `body-md` 16/24, `body-sm` 14/20)
- **`mono-data`** — Geist Mono-esque 13px token reserved for metadata (timestamps, match-score numerals) — a nice "developer" accent per the design brief
- Material Symbols Outlined — icon font, variable fill weight (`FILL 0` outline / `FILL 1` filled for active states)

### Shape & spacing
- Base 4px spacing scale (`xs 4 / sm 8 / md 16 / lg 24 / xl 40`)
- Sidebar fixed at 280px, container max 1280px, gutter 24px
- Radius scale: `sm 4px`, default `8px`, `md 12px`, `lg 16px`, `xl 24px`, `full` (pills)
- Elevation via tonal layering + 1px borders, not heavy shadows; one soft shadow token for hover/active states

### Component style rules (from designMd)
- Primary button: solid Deep Slate, white text, no gradient
- Secondary button: white background, 1px `outline-variant` border
- AI Action button: Blue fill, reserved for Generate/Analyze
- Inputs: 1px border → AI-Blue border + soft ring on focus
- Match Score: pill, green text on ~10%-opacity green background
- Tables: minimal header (`label-caps`), 1px row separators, no outer border ("bleeding" modern look)

---

## 4. Responsive Patterns

- **Not a fluid responsive system.** Stitch produced discrete Desktop (2560px canvas) and Mobile (780px canvas) artboards as separate screens/files rather than one page with breakpoint classes scaling from mobile to desktop.
- Tailwind breakpoint utilities (`sm:` `md:` `lg:` `xl:`) do appear inside the *desktop* files (up to 29 occurrences in Apply — Review & Submit), but they're used for **internal desktop layout adjustments** (e.g. `hidden md:flex` to hide the sidebar below `md`), not to build out a true mobile layout from the same markup.
- Mobile files are close to 780px-fixed-width mockups (bottom nav bar implied by icon rows, not verified in all files) rather than `min-width: 0` fluid layouts.
- Sidebar visibility itself is inconsistent: some desktop screens hide the sidebar at `md:`, one hides it at `xl:` (Work Experience), meaning the tablet breakpoint behavior differs screen to screen.
- **Implication for Next.js build**: none of these screens can be lifted as "the" responsive component — a real responsive layout (single sidebar component with `lg:` breakpoint, mobile bottom-nav swap) will need to be designed fresh, using the mobile screens only as content/IA reference, not layout code.

---

## 5. UX Rules (observed, not documented elsewhere)

- **AI attribution is explicit**: every AI-generated or AI-assisted element (match score, cover letter draft, CV tailoring) is marked with `smart_toy` or `auto_awesome` icon + blue "AI Action" styling — the product never presents AI output as indistinguishable from user input.
- **Wizard is linear, always 4 conceptual steps**: Select Profile → Prepare CV → Cover Letter → Review & Submit, with a persistent horizontal stepper.
- **Status color mapping is consistent within the tracker**: secondary/blue = active/in-progress, tertiary/green = success (offer, interview passed), error/red = rejected, neutral surface = draft/not-started.
- **Editable fields default to display mode**, switching to an edit affordance (pencil icon) rather than always-editable inputs — seen in Application Detail and Profile screens.
- **Confirmation via checkmarks**: completed CV sections show filled `check_circle` icons (Job detail/prepare-CV screens) to signal readiness before submission.
- **Notifications use a dot indicator, not a count badge** — unread state is binary (dot present/absent), not numeric.
- **Match percentage is treated as the primary trust signal** — placed prominently on cards, detail pages, and application tracker rows, always paired with the green tertiary token.

---

## 6. Inconsistencies

These are correctness/consistency problems in the current Stitch output that a Next.js build must **not** copy verbatim.

1. **Branding drift — "CareerFlow AI" vs "JobPilot AI".** Originally found in 4 of 22 screens (`Jobs`, `Apply — Select Profile`, `Apply — Prepare CV`, `Apply — Cover Letter`). **2026-08-19 re-check**: `Add Job` (a screen not in the original flagged list) is clean — title/logo read "JobPilot AI - Jobs". `Apply — Cover Letter` still has the leftover — `<title>Apply - Cover Letter | CareerFlow AI</title>` and header text "CareerFlow AI" are both still present as of this audit. Treat this as an unresolved, moving target — re-check the specific screen in use each time before treating it as a copy/content reference, don't assume the original 4-screen list is still exhaustive or still accurate.
2. **No shared sidebar navigation.** Originally sampled across 8 desktop screens: nav item count 9–14, order, icon choice, and icon *semantics* all differ per screen. **2026-08-19 re-check** (Dashboard desktop): sidebar now shows **13 items** — `dashboard`(Overview), `analytics`(Dashboard), `person`(Profile), `work`(Experience), `bolt`(Skills), `school`(Education), `description`(Documents), `contact_page`(CVs), `search`(Jobs), `equalizer`(Matches), `assignment`(Applications), `smart_toy`(Career Assistant), `settings`(Settings) — a different 13-item set than any previously sampled screen, confirming the drift is still active and worsening, not stabilizing. There is no single canonical IA in Stitch — this must be resolved as a product decision (`DESIGN_NORMALIZATION_PLAN.md` §2), never by picking whichever screen was checked most recently.
3. **Sidebar container styling diverges per screen**: positioning alternates between `fixed` and `sticky`; background alternates between `bg-primary-container` and `bg-on-background`; responsive-hide breakpoint alternates between `hidden md:flex` and `hidden xl:flex`.
4. **No shared button component.** Grepping all button `class` attributes across the project shows effectively zero exact duplicates for "primary" and "secondary" buttons — every screen re-derives padding, radius (`rounded-lg` vs `rounded-full` vs default), and color token by hand, so drift is already visible (e.g., primary CTA sometimes `bg-primary`, sometimes `bg-secondary-container`).
5. **Multiple incompatible input field styles** coexist: bordered box with `rounded`, bordered box with `rounded-DEFAULT` + `h-12`, and an underline-only variant (`border-x-0 border-t-0 border-b`) — three different input languages with no documented rule for when to use which.
6. **designMd color prose vs. literal tokens mismatch.** The design system's written brief describes "Deep Slate `#0F172A`" for primary and calls out a distinct green tertiary, but the literal Tailwind `primary` token shipped in every screen is pure `#000000`, and `tertiary` is also literally `#000000` (green only appears via the `-fixed`/`-container` variants). Anyone implementing from the prose alone would pick the wrong hex.
7. **Wizard step labels are incomplete/inconsistent.** Originally: the Apply — Select Profile stepper listed only "Profile / Cover Letter / Review" (3 items), missing "Prepare CV". **2026-08-19 re-check found the drift is worse than a single missing label**: `Apply — Review & Submit` now shows a **5-step** stepper — "Profile / CV / Cover Letter / Review / Apply" — while `Apply — Cover Letter` shows a **4-step** stepper with entirely different wording — "Info / Resume / Cover Letter / Review". No two stepper instances checked across this audit's lifetime have agreed on either step count or step labels. This confirms `DESIGN_NORMALIZATION_PLAN.md`'s decision to build one shared `ApplyStepper` component with a single hardcoded 4-step model (§3/§14) is correct and necessary — no per-screen stepper markup should ever be ported as-is.
8. **Mobile IA doesn't mirror desktop 1:1.** "Professional Profile Editor" (desktop) and "Profile Editor" (mobile) appear to be different layouts/scopes rather than a responsive variant of the same screen; the apply wizard collapses from 4 desktop screens into 1 combined mobile screen with different structure, not just re-flowed content.
9. **Accessibility markup is present in only 2 of 22 screens** (`aria-*` attributes found only in Work Experience Mobile and Job Match Details Mobile) — the rest rely purely on visual styling with no ARIA roles/labels on interactive elements, icon-only buttons, or status badges.
10. **`<form>` elements are used in only 3 of 22 screens**, even though most screens contain multiple input fields — the majority of "forms" are just visually-styled inputs with no semantic form wrapper, which is expected for static mockups but must not be carried into the real implementation.

---

## 7. Missing States

No screen in the project demonstrates any of the following, which every corresponding real feature will need:

- **Loading states** — no skeleton/spinner pattern exists anywhere. The only `animate-pulse` usages found are (a) a decorative blurred "depth" backdrop on Add Job, unrelated to real loading, and (b) a "live" status dot on Applications Tracker Mobile, not a loading indicator.
- **Empty states** — exactly one exists, in Apply — Review & Submit, and it is **HTML-commented out** ("Empty State Variant... included as per prompt request" — never rendered). Every list/collection screen (Jobs, Applications Tracker, Documents, Work Experience) needs a real empty state and currently has none.
- **Error states** — no error banner, inline validation error, toast, or failed-request pattern anywhere in the set.
- **Success/confirmation toasts** — no transient success feedback pattern (e.g., after saving profile, submitting application) is shown; only the multi-step wizard's final "Review & Submit" screen implies success contextually.
- **Partial/degraded data states** — no pattern for a job with a missing company logo, a profile with incomplete sections (beyond the checklist icons on Prepare CV), or a document that failed to parse/scan.
- **Pagination / infinite scroll** — Jobs list and Applications Tracker show a fixed set of rows with no "load more," page controls, or item-count indicator.
- **Permission/access-denied states** — none, expected given no auth screens exist at all.
- **Offline/network-error states** — none.
- **Field-level validation** (required field, invalid format, character limits) — no red/error input variant appears in any form screen.

---

## 8. Recommended Next.js Component Structure

Proposed mapping onto the project's standard architecture (`app/`, `components/ui`, `components/sections`, `components/features`, `lib/`), per the VIDAL ECOSYSTEM master standard. **No code is generated here** — structure only.

```
app/
├── [locale]/
│   ├── (auth)/                      # NOT covered by Stitch screens — net-new
│   │   ├── login/
│   │   └── signup/
│   └── (dashboard)/
│       ├── layout.tsx               # AppShell: Sidebar + Topbar, single source of truth
│       ├── page.tsx                 # Dashboard
│       ├── jobs/
│       │   ├── page.tsx             # Jobs list (Jobs desktop/mobile)
│       │   ├── [jobId]/page.tsx     # Job Match Details
│       │   └── new/page.tsx         # "Add Job" — as a route, not just a slide-over
│       ├── apply/[jobId]/
│       │   ├── layout.tsx           # Wizard shell + ApplyStepper (fixes step-count bug)
│       │   ├── profile/page.tsx     # Step 1: Select Profile
│       │   ├── cv/page.tsx          # Step 2: Prepare CV
│       │   ├── cover-letter/page.tsx# Step 3: Cover Letter
│       │   └── review/page.tsx      # Step 4: Review & Submit
│       ├── applications/
│       │   ├── page.tsx             # Applications Tracker
│       │   └── [applicationId]/page.tsx # Application Detail
│       ├── documents/page.tsx       # Documents library
│       └── profile/
│           ├── page.tsx             # Professional Profile Editor
│           ├── personal/page.tsx    # Edit Personal Information
│           └── experience/page.tsx  # Work Experience
```

```
components/
├── ui/                              # primitives — one canonical version each
│   ├── button.tsx                   # variants: primary | secondary | ai-action | ghost
│   ├── input.tsx                    # single input language (resolve §6.5)
│   ├── badge-status.tsx             # dot + label pill, status→color map from §5
│   ├── badge-match-score.tsx        # green pill, % value
│   ├── card.tsx
│   ├── avatar.tsx
│   ├── skeleton.tsx                 # NEW — no Stitch reference, must design
│   ├── empty-state.tsx              # NEW — icon + heading + body + CTA, generalized
│   ├── error-state.tsx              # NEW
│   └── toast.tsx                    # NEW
├── sections/
│   ├── app-sidebar.tsx              # ONE nav config (resolve §6.2/6.3), icon+label+active
│   ├── app-topbar.tsx               # search + notifications (dot) + settings + avatar
│   └── section-header.tsx           # headline + description, reused across detail/editor pages
└── features/
    ├── jobs/
    │   ├── job-card.tsx
    │   ├── job-list.tsx              # + empty/loading/error states
    │   └── add-job-panel.tsx         # slide-over, reusable Sheet primitive underneath
    ├── apply/
    │   ├── apply-stepper.tsx         # single source of truth for 4 steps + labels
    │   ├── profile-selector.tsx
    │   ├── cv-preview.tsx
    │   ├── cover-letter-editor.tsx
    │   └── review-summary.tsx
    ├── applications/
    │   ├── applications-table.tsx    # desktop
    │   ├── applications-list.tsx     # mobile card list
    │   └── application-timeline.tsx
    ├── documents/
    │   ├── document-card.tsx
    │   └── document-grid.tsx
    └── profile/
        ├── personal-info-form.tsx
        ├── work-experience-list.tsx
        └── professional-profile-editor.tsx
```

```
lib/
├── ai/                               # wrappers around AI-generated content (CV, cover letter, match score)
├── validations/                      # Zod schemas for every form identified in §2 (currently unvalidated in Stitch)
└── design-tokens/
    └── theme.ts                      # single TS export of the Stitch designMd tokens — resolves §6.6 mismatch
```

### Build-order notes
- Build `app-sidebar.tsx` and `app-topbar.tsx` **first** and treat them as the nav source of truth — do not port any single screen's sidebar markup as-is (§6.2).
- Design `skeleton.tsx`, `empty-state.tsx`, `error-state.tsx` before wiring real data — Stitch provides no usable reference for any of them (§7).
- Resolve the input-field variant question (§6.5) as a single decision before building `ui/input.tsx`.
- Rename "CareerFlow AI" references are irrelevant to code (they're in Stitch source only) but confirm the correct product name with the user before using any of those 4 screens as copy/content reference.
