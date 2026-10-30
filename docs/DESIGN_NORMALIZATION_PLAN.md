# JobPilot AI — Design Normalization Plan

## Public information pages (2026-10-17)

`/about`, `/privacy`, `/terms` share a compact public header, 4xl reading column,
existing surface/text tokens and a wrapping footer with contact/legal links.
These pages do not use the authenticated dashboard navigation. Spanish text is
marked `lang=es`; a new marketing design or separate mobile tree is not introduced.
Login links expose these pages before users authenticate.

> Defines the **canonical** JobPilot AI design rules, derived from `docs/STITCH_DESIGN_INVENTORY.md`.
> This is the single source of truth to build against. Where the 22 Stitch screens disagree with each other, the rule below wins — screens do not.
> No Stitch project was modified to produce this plan. No application code is generated here.

---

## 1. Canonical Product Branding

- **Product name: "JobPilot AI"** — everywhere, in every screen, title tag, header logo, footer, and copy.
- **"CareerFlow AI" is banned.** It must not appear in any Stitch screen, any component, any copy string, or any commit.
- Known occurrences to purge (from inventory §6.1): `Jobs`, `Apply — Select Profile`, `Apply — Prepare CV`, `Apply — Cover Letter` (title tag + header logo text in all four).
- Logo lockup: `font-display`/`font-headline-md` bold wordmark "JobPilot AI", no icon mark currently defined — treat as text-only wordmark unless/until a mark is designed (product decision, not blocking).

---

## 2. Canonical Desktop Sidebar

One nav component. One item list. No screen re-derives this.

### Navigation items (top section, in this exact order)

| Order | Label | Route | Icon (`material-symbols-outlined`) | Active fill |
|---|---|---|---|---|
| 1 | Dashboard | `/` | `dashboard` | `FILL 1` when active, `FILL 0` default |
| 2 | Jobs | `/jobs` | `work` | `FILL 1` / `FILL 0` |
| 3 | Applications | `/applications` | `assignment` | `FILL 1` / `FILL 0` |
| 4 | Documents | `/documents` | `description` | `FILL 1` / `FILL 0` |
| 5 | Profile | `/profile` | `person` | `FILL 1` / `FILL 0` |

### Navigation items (bottom/footer section)

| Order | Label | Route | Icon |
|---|---|---|---|
| 6 | Help | `/help` | `help` |
| 7 | Settings | `/settings` | `settings` |

**Rationale for this set**: matches exactly the flows the Stitch inventory confirms exist (§1 of the inventory) — Dashboard, Jobs, Applications, Documents, Profile — plus the two utility items (Help, Settings) that appeared in most sampled screens. Everything else observed in the 6–14-item variants (`analytics`, `bolt`, `school`, `contact_page`, `business_center`, `groups`, `smart_toy`, `handshake`, `psychology`, `star`/`star_half`, `article`, `task`, `work_history`, `logout`) is either a **sub-section of Profile** (Work Experience, Professional Profile, Personal Info live under `/profile`, not as top-level sidebar items) or not tied to any confirmed screen and is dropped from the canonical sidebar. `logout` moves to the user-menu (avatar dropdown in the top bar), not the sidebar.

### Container rules
- Position: `fixed left-0 top-0 h-full`, width `280px` (the `sidebar-width` token) — **never `sticky`**.
- Background: `bg-surface-container-lowest` (light) in all states — do **not** alternate between `bg-primary-container` and `bg-on-background` as different screens currently do.
- Border: `border-r border-outline-variant`.
- Responsive hide breakpoint: **`lg:` only** — hidden below `1024px`, always visible at `lg:` and above. (Resolves the `md:` vs `xl:` inconsistency — see §14.)

### Active state behavior
- Active item: background `bg-secondary-container`, text `text-on-secondary-container`, icon `FILL 1`, `rounded-lg`.
- Inactive item: text `text-on-surface-variant`, icon `FILL 0`, `hover:bg-surface-container-high` + `hover:text-on-surface` transition.
- Active state is driven by the current route segment (`usePathname()` match), not manual per-screen styling.
- Only one item active at a time; sub-routes under `/profile/*` keep the `Profile` item active.

---

## 3. Canonical Mobile Navigation

> **Superseded 2026-08-20 (Phase 2A)**: this section originally proposed reusing the same 5 items as desktop (`Dashboard`/`Jobs`/`Applications`/`Documents`/`Profile`). That draft is replaced by the tab set below, approved as part of the Phase 2A app-shell task — it also matches what the actual Stitch mobile Dashboard screen (`f7b0c76b8afe46a284055c2925fe7d14`) independently implements (`dashboard`/`person`/`business_center`/`send`/`more_horiz`), confirming this is the right IA rather than an invented one. **Implemented** in `src/lib/navigation/nav-config.ts` (`MOBILE_NAV_TABS`).

- **Bottom tab bar**, fixed, exactly 5 items: `Home` (`/`), `Profile` (`/profile`), `Jobs` (`/jobs`), `Applications` (`/applications`), `More` (`/more`).
- Icons reuse the desktop sidebar's vocabulary (§2) — `dashboard`, `person`, `work`, `assignment`, `more_horiz` — rather than the raw, inconsistent icon choice found in the Stitch mobile mockup for Jobs/Applications (`business_center`/`send`), per this section's own "reuse only the icon vocabulary" principle.
- `Documents`, `Help`, and `Settings` are not top-level tabs (5-tab limit) — they are reachable from the `More` tab (`src/app/(dashboard)/more/page.tsx`), preserving full functional parity with desktop per the approved mobile-parity product decision.
- Active tab: icon `FILL 1` + `text-secondary`; inactive: icon `FILL 0` + `text-on-surface-variant`.
- Bottom bar height: `64px`, `bg-surface-container-lowest`, `border-t border-outline-variant`, safe-area padding for iOS home indicator.
- No hamburger/drawer menu — the inventory shows a stray `menu` icon on 2 desktop screens (Documents, Job Match Details) with no corresponding drawer implementation anywhere; this pattern is **dropped**, not carried forward.
- Multi-step flows that collapse on mobile (the Apply wizard: 4 desktop screens → 1 combined mobile screen per inventory §6.8) keep the **same 4 logical steps**, just presented as sequential full-screen steps with a shared `ApplyStepper` component (§6 canonical stepper below), not a different IA. Not built yet (Phase 5).

---

## 4. Canonical Top Bar

- Height: `64px`, `bg-surface`, `border-b border-outline-variant`, sticky to top of content area (not the whole viewport — sidebar has its own fixed positioning).
- **Left**: page title (`headline-md`) on mobile where sidebar is hidden; search input on desktop only (`hidden lg:flex`), icon `search` inside input, placeholder text scoped to current section (e.g. "Search jobs...").
- **Right**, fixed order: Notification bell → Settings icon → divider (`h-8 w-px bg-outline-variant`) → Avatar (with dropdown: Profile, Settings, **Logout**).
- **Notification bell**: unread state = single dot (`absolute top-2 right-2 w-2 h-2 rounded-full bg-error`), never a numeric badge — this matches the one consistent UX rule observed (inventory §5).
- **Avatar**: 32px circle, `border border-outline-variant`, `hover:ring-2 ring-secondary-container`.
- Settings icon in the top bar is a shortcut to `/settings`; it is **not** a duplicate of the sidebar Settings item's function — both route to the same page, this is intentional redundancy for reachability, not an inconsistency.

---

## 5. Canonical Buttons

Five variants only. No screen may hand-roll a sixth.

| Variant | Background | Text | Border | Radius | Use for |
|---|---|---|---|---|---|
| **Primary** | `bg-primary` (`#000000`) | `text-on-primary` (white) | none | `rounded-lg` (8px) | Main CTA per screen (one per view) — Submit, Save, Continue |
| **Secondary** | `bg-surface-container-lowest` (white) | `text-on-surface` | `border border-outline-variant` | `rounded-lg` | Secondary actions — Cancel, Back, Export |
| **AI Action** | `bg-secondary` (`#0058be`) | `text-on-secondary` (white) | none | `rounded-lg` | AI-triggered actions only — Generate, Analyze, Tailor CV; always paired with `smart_toy` or `auto_awesome` icon (§5 of inventory, UX rule preserved) |
| **Destructive** | `bg-error` | `text-on-error` (white) | none | `rounded-lg` | Delete, Remove, Reject — confirmation dialog required before firing |
| **Ghost** | transparent | `text-on-surface-variant`, `hover:text-on-surface` | none | `rounded` | Low-emphasis inline actions — table row actions, dismiss |
| **Icon button** | transparent, `hover:bg-surface-container-high` | icon `text-on-surface-variant` | none | `rounded-full`, 40×40px hit area, 20–24px icon | Bell, settings, kebab menus, edit-pencil affordance |

Rules:
- Radius is **always `rounded-lg` (8px)** for text buttons — never `rounded-full` for a button with a text label (`rounded-full` is reserved for icon buttons and badges only). This directly overrides the drift documented in inventory §6.4.
- Padding: `px-4 py-2` default size, `px-6 py-2.5` for primary CTA on marketing-weight screens (e.g. empty-state CTA), `px-3 py-1.5` for compact/table-inline buttons.
- Disabled state: `opacity-50 cursor-not-allowed`, no hover effects — not present in any Stitch screen, must be added new.
- Loading state: label replaced or prefixed with a 16px spinner, button stays same width (no layout shift) — not present in any Stitch screen, must be added new.

---

## 6. Canonical Inputs and Form Controls

One input language, resolving the 3-way drift in inventory §6.5.

- **Standard text input**: `bg-surface-container-lowest`, `border border-outline-variant`, `rounded-lg`, `h-12`, `px-4`. Focus: `focus:border-secondary focus:ring-2 focus:ring-secondary/50 focus:outline-none`.
- **Search input** (top bar / list filters only): same as standard, plus `pl-10` for a leading `search` icon.
- **Underline-only inputs are retired.** The underline variant (`border-x-0 border-t-0 border-b`) seen in one screen is dropped — it exists nowhere else and adds a second visual language for no functional reason.
- **Textarea**: same border/radius/focus rules as standard input, `min-h-[120px]`, `resize-y`.
- **Checkbox/radio**: `accent-secondary`, `rounded` (checkbox) / `rounded-full` (radio), `focus:ring-secondary`, `border-outline-variant`.
- **Label**: `label-caps` or `body-sm font-medium`, always above the field, always programmatically associated (`<label for>` / `htmlFor`) — not just visually adjacent (inventory §6.9 accessibility gap).
- **Required field indicator**: `*` in `text-error` next to label — not present in any Stitch screen, must be added new.
- **Error state (new — no Stitch reference)**: `border-error`, `focus:ring-error/50`, helper text below field in `text-error text-body-sm`, paired with an `error` icon at 16px.
- **Helper/hint text**: `text-on-surface-variant text-body-sm`, below field, replaced by error text when invalid (never shown simultaneously).
- Every field group is wrapped in a real `<form>` with semantic submission handling — Stitch's mockups skip this in 19 of 22 screens (inventory §6.10); real implementation always uses one.

---

## 7. Canonical Cards

- **Base card**: `bg-surface-container-lowest`, `border border-outline-variant`, `rounded-lg` (12px, the `md` token) for standard cards, `rounded-xl` (16px) for large dashboard/bento widgets.
- **Hover** (only for interactive/clickable cards): `hover:shadow-[0_4px_6px_-1px_rgb(0_0_0_/_0.05),0_2px_4px_-2px_rgb(0_0_0_/_0.05)]` + `hover:border-secondary/40`, `transition-all`.
- **Padding**: `p-md` (16px) default, `p-lg` (24px) for dashboard widgets and detail-page panels.
- **Card header** (when present): title `headline-md` or `body-lg font-semibold`, optional right-aligned action (icon button or link), separated by `border-b border-outline-variant` when the card has internal sections.
- **Job card** (specific composition): logo/icon (40px, `rounded`) → title + company (`body-lg font-semibold` / `body-sm text-on-surface-variant`) → match score badge (top-right, §8) → tag row (skills/location as small pills) → footer CTA row.
- **Document thumbnail card**: `aspect-[1/1.4]` preview tile, filename below, kebab menu top-right — carried forward as-is from inventory §2, it's the one component pattern with no observed drift.
- No card in the canonical system uses a dashed border **except** the empty-state container (§11) — dashed border is reserved exclusively for "nothing here yet" affordances so it stays a recognizable signal.

---

## 8. Canonical Badges and Status Indicators

- **Structure**: `inline-flex items-center gap-xs px-sm py-xs rounded-full` + a `w-1.5 h-1.5 rounded-full` dot + `label-caps` text. This pattern was already consistent across every screen that used it (inventory §2) — keep verbatim.
- **Status → color map** (locked from inventory §5, the one fully-consistent UX rule found):

| Status | Background | Text/dot |
|---|---|---|
| Draft / Not started | `bg-surface-variant` | `text-on-surface` / `bg-on-surface-variant` dot |
| In progress / Active | `bg-secondary-container` | `text-on-secondary-container` / `bg-on-secondary-container` dot |
| Success / Offer / Interview passed | `bg-tertiary-container` | `text-on-tertiary-container` / `bg-on-tertiary-container` dot |
| Rejected / Failed | `bg-error-container` | `text-on-error-container` / `bg-on-error-container` dot |

- **Match Score badge** (distinct component, not a generic status badge): pill, green text on ~10%-opacity green background per designMd spec, always shows the numeric `%` in `mono-data` font, always paired implicitly with the AI-attribution rule (§9 of inventory) even though it has no icon itself — the surrounding context (card/section) must carry the `smart_toy` cue once, not on every badge instance.
- **AI attribution badge/icon**: `smart_toy` (16–18px) or `auto_awesome` (14–16px) next to any AI-generated content label — mandatory per inventory §5, not optional styling.
- Badges never use `rounded-lg` — pill shape (`rounded-full`) is exclusive to status/score badges, distinguishing them at a glance from buttons (§5) which never use `rounded-full`.

---

## 9. Canonical Spacing and Radius Rules

Locked from the Stitch `designMd` tokens (inventory §3 — this part of the design system was already consistent, keep it exactly):

**Spacing scale** (base unit 4px):
| Token | Value | Use |
|---|---|---|
| `xs` | 4px | icon-to-text gaps, tight inline spacing |
| `sm` | 8px | internal component padding |
| `md` | 16px | default card padding, form field gaps |
| `lg` | 24px | spacing between major sections, dashboard widget padding |
| `xl` | 40px | page-level top/bottom margins |

**Radius scale**:
| Token | Value | Use |
|---|---|---|
| `sm` | 4px | checkboxes, small tags |
| default | 8px | buttons, inputs |
| `md` | 12px | standard cards |
| `lg` | 16px | large cards, modals, bento widgets |
| `full` | 9999px | badges, pills, avatars, icon buttons |

**Rule of thumb** (new — resolves inventory §6.4/§6.5 drift): if it's a card or container → `md`/`lg`. If it's an interactive control with text → default (8px), never `full`. If it's a pill/badge/avatar/icon-only control → `full`, never a fixed-px radius.

**Layout grid**: `container-max: 1280px`, `gutter: 24px` desktop / `16px` mobile, sidebar fixed `280px`, content area is the remaining fluid width up to `container-max`.

---

## 10. Loading States

Not present anywhere in Stitch (inventory §7) — defined fresh.

- **Page-level load**: full-width skeleton mirroring the target layout (see §13) — never a full-page spinner/blocking overlay.
- **Inline/section load** (e.g. refreshing a list after a filter change): skeleton rows/cards in place, existing content fades to 40% opacity + skeleton overlays until new data resolves, no layout shift.
- **Button load** (form submit, AI generate action): spinner replaces or precedes label, button disabled, width locked — see §5.
- **AI-generation load** (cover letter, CV tailoring — a first-class flow per inventory §5): use a distinct "AI is working" treatment — animated `smart_toy`/`auto_awesome` icon + short status text ("Analyzing job description...", "Drafting cover letter...") rather than a generic spinner, to keep the AI-attribution language consistent with the rest of the system.
- Never repurpose `animate-pulse` for anything other than an actual loading indicator — the inventory found it misused as a decorative backdrop and as a "live" status dot; both of those usages are retired.

---

## 11. Empty States

One canonical component (`ui/empty-state.tsx`), built from the single (currently disabled) example found in Stitch (inventory §7):

- Container: dashed border (`border border-outline-variant border-dashed`), `rounded-xl`, centered content, `p-xl`.
- Icon: 32px, `text-outline`, semantically relevant to the empty collection (e.g. `search_off` for no jobs, `folder_open` for no documents, `assignment` outline for no applications).
- Heading: `headline-md font-bold`.
- Body: `body-md text-on-surface-variant`, 1–2 sentences, explains *why* it's empty and *what to do*.
- CTA: primary button when there's a clear next action (e.g. "Add your first job"), omitted when there isn't (e.g. filtered-to-zero-results — show a "Clear filters" ghost button instead).
- Required on: Jobs list, Applications Tracker, Documents library, Work Experience list, and any filtered/searched view that returns zero results (distinct copy from the "true empty" case — "No results for 'X'" vs "No jobs yet").

---

## 12. Error States

No reference in Stitch at all (inventory §7) — defined fresh, reusing existing color tokens only:

- **Inline field error**: see §6 (border-error, helper text, icon).
- **Section/card-level error** (e.g. a widget failed to load): card content replaced with icon (`error` or `wifi_off`, `text-error`, 24px) + short message + "Retry" ghost/secondary button. Card keeps its normal border/padding so layout doesn't jump.
- **Page-level error** (e.g. detail page for a deleted/inaccessible job): centered state, same layout skeleton as empty state but `text-error` icon and a "Back to Jobs" secondary button instead of a creation CTA.
- **Toast/global error** (e.g. failed save, network drop): top-right toast, `bg-error-container`/`text-on-error-container`, `error` icon, auto-dismiss after ~6s or manual close, one at a time (queue, don't stack).
- **Form submission error**: banner at top of form, `bg-error-container`, summarizes what failed; individual fields still show their own inline errors per §6.
- Every error state must offer a next action (Retry / Back / Contact support) — never a dead end.

---

## 13. Skeleton Patterns

Also entirely new (inventory §7):

- **Primitive**: `ui/skeleton.tsx` — a `bg-surface-container-highest` (or `-high`) block with `animate-pulse`, radius matching whatever it's standing in for (text line = `rounded`, avatar = `rounded-full`, card = `rounded-lg`/`rounded-md`).
- **Composed skeletons** (built from the primitive, one per major list/detail view — not generic):
  - Job card skeleton: logo circle + 2 text lines + badge pill + tag row placeholders.
  - Table row skeleton: cell-width blocks matching the Applications Tracker column layout.
  - Document card skeleton: `aspect-[1/1.4]` block + filename line.
  - Detail page skeleton: header block + 2–3 section blocks matching the real page's card layout.
- Skeleton count on a list = the number of items likely to be visible above the fold (3–6), not a fixed arbitrary number.
- Never mix a skeleton and a spinner for the same loading event — pick one per surface (skeleton for content-shaped loads, spinner for button/action loads).

---

## 14. Responsive Behavior

Resolving inventory §4/§6.3/§6.8 (discrete desktop/mobile artboards, inconsistent breakpoints, non-mirrored IA):

- **Single breakpoint strategy**: `lg` (1024px) is the only structural breakpoint that changes layout topology (sidebar vs bottom-tab-bar). Below `lg`, everything is a single-column, `sm`/`md` are used only for internal spacing/typography scaling, never for hiding/showing the primary navigation.
- **No screen-specific breakpoint exceptions.** The inventory found the sidebar hidden at `md:` in most screens but `xl:` in one (Work Experience) — under this plan every layout uses `lg:` uniformly.
- **Desktop and mobile are one component tree**, not two separate pages/screens — Stitch's mobile screens are used only as *content and IA reference* (what to show, what to omit, what collapses), never as separate layout code to port 1:1.
- **The Apply wizard**: desktop keeps the 4-screen-equivalent step layout (stepper + full content per step, in a wide two/three-column layout where space allows); mobile keeps the same 4 logical steps as sequential full-screen views, driven by one shared `ApplyStepper` + step-route model — not a structurally different flow (fixing inventory §6.8).
- **Tables → cards**: any data table (Applications Tracker) collapses to a stacked card list below `lg`, reusing the same status badge and data fields — this pattern already existed informally (desktop table vs mobile "Applications Tracker (Mobile)" card list) and is kept, just formalized as one responsive component instead of two screens.
- **Touch targets**: minimum 40×40px hit area on mobile for all icon buttons and nav items, even where the visual icon is smaller (matches §5 icon button spec).

---

## 15. Accessibility Rules

Only 2 of 22 screens had any `aria-*` markup (inventory §6.9) — this section is a baseline requirement for implementation, not a normalization of existing patterns:

- Every icon-only button (bell, settings, kebab menu, edit-pencil, close) gets an `aria-label` describing the action, not the icon name.
- Every form input has a programmatically associated `<label>` (§6) — placeholder text is never a substitute for a label.
- Status badges and match-score badges include visually-hidden text for the status/value when the color alone would otherwise be the only signal (color is never the sole means of conveying status — required for WCAG 1.4.1).
- Active nav item is marked with `aria-current="page"`.
- Modals/slide-over panels (Add Job pattern) trap focus, are dismissible via `Esc`, and return focus to the trigger element on close.
- The wizard stepper exposes current step via `aria-current="step"` and each step is reachable/announced for screen readers, not just visually highlighted.
- Toasts (§12) use `role="status"` (non-error) or `role="alert"` (error) so they're announced without stealing focus.
- Color contrast: all text/background combinations must meet WCAG AA (4.5:1 body text, 3:1 large text/icons) — verify token pairs during implementation, since Stitch's palette was authored for visual fidelity, not contrast-checked.
- Skeletons and loading spinners are marked `aria-busy="true"` on the containing region, with a visually-hidden "Loading…" announcement.

---

## 16. Which Stitch Screens Require Corrections

These are content/branding fixes Stitch screens need **if they continue to be used as visual reference** — listed for completeness, but per this task no Stitch edits are made now.

| Screen | Required correction |
|---|---|
| Jobs (desktop) | Replace "CareerFlow AI" → "JobPilot AI" in `<title>` and header logo |
| Apply — Select Profile | Replace "CareerFlow AI" → "JobPilot AI" (2 occurrences); stepper must list all 4 steps (currently missing "Prepare CV") |
| Apply — Prepare CV | Replace "CareerFlow AI" → "JobPilot AI" in `<title>` and header logo |
| Apply — Cover Letter | Replace "CareerFlow AI" → "JobPilot AI" in `<title>` and header logo |
| All desktop screens with a sidebar (8+ sampled) | Align to the canonical nav item list/order/icons in §2 — every sidebar currently disagrees with at least one other screen |
| Apply — Review & Submit | Un-comment and wire up the existing empty-state markup as the real empty state (only real reference asset available) rather than leaving it dead code |
| Work Experience (desktop) | Sidebar hide breakpoint should move from `hidden xl:flex` to `hidden lg:flex` to match §2/§14 |

---

## 17. Inconsistencies to Solve Only in Code (not by editing Stitch)

Some issues are cheaper, more correct, or only meaningful to fix at the component/implementation layer — editing 22 static Stitch mockups to "fix" these would be wasted effort or actively misleading:

- **Shared button/input/badge components** (§5–§8): the fix *is* building `components/ui/*` as single-source components. Stitch screens will always show hand-authored per-screen markup by nature of the tool; there's no benefit to hunting down and editing every button in 22 files.
- **Loading, error, and skeleton states** (§10, §12, §13): these are runtime/data-driven states that static mockups fundamentally can't represent well. Design them directly in code against the canonical tokens, don't ask Stitch to fake more mockup variants.
- **Accessibility markup** (`aria-*`, focus management, semantic `<form>`s) (§15): HTML mockups from a design tool are not the right layer for this — it belongs entirely in the React component implementation.
- **`designMd` prose-vs-token mismatch** (inventory §6.6, e.g. "Deep Slate #0F172A" described but `#000000` shipped): resolve by having `lib/design-tokens/theme.ts` be the single typed export of the *tokens* (not the prose) — code should never read the descriptive Markdown as a source of truth in the first place, so the mismatch becomes moot once implementation starts.
- **Responsive unification** (§14): building one responsive component per screen family (not desktop+mobile as separate implementations) is a code architecture decision; there's no useful Stitch edit that "merges" two separate screens into one responsive artboard.
- **Wizard step routing/state** (`ApplyStepper` single source of truth): belongs in a shared component + route structure, not in per-screen static stepper markup.

---

## 18. Prioritized Normalization Checklist

Ordered by build-blocking impact — items higher on the list must be settled before implementation starts on anything that depends on them.

1. ~~Confirm canonical branding~~ — **DONE**: "JobPilot AI" used everywhere in implemented code (`<title>`, sidebar wordmark).
2. ~~Confirm canonical sidebar IA (§2) with the user/product owner~~ — **CONFIRMED**: Dashboard, Jobs, Applications, Documents, Profile, with Help and Settings in the sidebar footer, exactly matching §2's proposed 5+2 structure.
3. ~~Lock design tokens as code~~ — **DONE** (Phase 2A): `src/app/globals.css` (`@theme`, Tailwind v4 CSS tokens) + `src/lib/design-tokens/theme.ts` (typed mirror for JS/TS logic), built from the literal Stitch tokens, not the prose.
4. ~~Build `components/ui` primitives~~ — **DONE** (Phase 2A), except `toast.tsx`: `button.tsx`, `input.tsx`, `badge-status.tsx`, `badge-match-score.tsx`, `card.tsx`, `skeleton.tsx`, `empty-state.tsx`, `error-state.tsx`, plus `icon.tsx` (Material Symbols wrapper, not originally listed here). `toast.tsx` isn't needed yet — no flow triggers a toast this phase.
5. ~~Build `app-sidebar.tsx` and mobile bottom-tab-bar~~ — **DONE** (Phase 2A): `src/components/sections/app-sidebar.tsx` + `bottom-tab-bar.tsx`, both driven by `src/lib/navigation/nav-config.ts` (see §3's superseded-mobile-set note above).
6. ~~Build `app-topbar.tsx`~~ — **DONE** (Phase 2A): `src/components/sections/app-topbar.tsx`, including the Professional Profile selector (`professional-profile-selector.tsx`), notification bell placeholder, and avatar/user-menu placeholder.
7. **Build `ApplyStepper`** as one shared component consumed by both desktop and mobile apply routes (§3, §14, resolves inventory §6.7/§6.8) — not built yet, Phase 5.
8. **Define accessibility baseline** (§15) as a checklist applied to every component above as it's built, not retrofitted later — partially applied in Phase 2A (labeled inputs, `aria-current`, `aria-label` on icon buttons, `role="alert"`/`role="progressbar"` where applicable); a full audit is Phase 7 scope.
9. ~~Apply responsive rules (§14)~~ — **DONE** (Phase 2A): `lg:` is the only structural breakpoint used across `app-sidebar.tsx`/`bottom-tab-bar.tsx`/`app-shell.tsx`.
10. *(Lower priority, can trail implementation)* Correct the reference Stitch screens per §16, if/when Stitch continues to be used for visual iteration.

---

## Issue Classification

Every inconsistency or gap identified in `STITCH_DESIGN_INVENTORY.md`, classified:

| # | Issue | Classification |
|---|---|---|
| 1 | "CareerFlow AI" branding in 4 screens | **Fix in Stitch** (if screens stay in use as reference) |
| 2 | No shared/canonical sidebar nav (item set, order, icons differ per screen) | **Product decision confirmed** (Dashboard, Jobs, Applications, Documents, Profile; Help/Settings in footer) → **Normalize during implementation** (build as one component, Phase 1B) |
| 3 | Sidebar container styling diverges (fixed/sticky, background, breakpoint) | **Normalize during implementation** |
| 4 | No shared button component / button style drift | **Normalize during implementation** |
| 5 | 3 incompatible input field styles | **Normalize during implementation** |
| 6 | `designMd` prose vs. literal token mismatch (`#0F172A` vs `#000000`) | **Normalize during implementation** (code reads tokens, not prose) |
| 7 | Apply wizard stepper missing a step label | **Fix in Stitch** (if screen stays in use) + **Normalize during implementation** (shared `ApplyStepper`) |
| 8 | Mobile IA doesn't mirror desktop 1:1 (Profile Editor, Apply wizard) | **Needs product decision** (confirm intended mobile scope) |
| 9 | Accessibility markup present in only 2/22 screens | **Normalize during implementation** (not a Stitch-layer concern) |
| 10 | `<form>` used in only 3/22 screens | **Normalize during implementation** |
| 11 | No loading states anywhere | **Normalize during implementation** |
| 12 | No live empty states (one exists, commented out) | **Fix in Stitch** (un-comment, as reference) + **Normalize during implementation** (build real component) |
| 13 | No error states anywhere | **Normalize during implementation** |
| 14 | No skeleton patterns anywhere | **Normalize during implementation** |
| 15 | No pagination/infinite-scroll pattern | **Needs product decision** (which approach for Jobs/Applications lists) |
| 16 | No permission/access-denied states | **Needs product decision** (depends on auth/role model, not yet designed) |
| 17 | No offline/network-error pattern | **Normalize during implementation** |
| 18 | No field-level validation states | **Normalize during implementation** |
| 19 | Desktop/mobile as discrete artboards, inconsistent breakpoints | **Normalize during implementation** |
| 20 | Missing flows entirely (auth, settings, notifications center, billing, search results, 404, help) | **Needs product decision** (scope/priority of each, then design + build) |

---

**Status**: Plan complete. Stitch project untouched. Canonical sidebar IA (§2/checklist #2) is now **confirmed** — see above. The general mobile functional-parity principle is also confirmed (`ROADMAP.md` Phase 0), but the specific screen-level question in issue #8 (whether Profile Editor / Apply wizard mobile screens should be redesigned to mirror desktop more closely, or the current divergent mobile layouts are acceptable) remains open and should be settled before or during the `components/ui` build in Phase 1B.

## Public-entry creator introduction (2026-10-28)

Owner-requested introduction on `/`, `/login` and `/install`: reuse the canonical
Modal (§15), button treatments (§5), existing typography/tokens and responsive
stacking. No new visual system or Stitch edit. Show once per browser after a short
hydration delay, with immediate dismissal, keyboard focus handling and English
portfolio/contact links. Keep auth callbacks and recovery flows uninterrupted.
English is the first-visit locale; the public install page offers EN/DE/ES selection.

## Candidate journey and reply inbox (2026-10-30)
Public /welcome explains the product with a clearly labelled example, one profile CTA and existing language controls. The signed-in home uses four numbered navigation links: find, prepare, track, read replies. Keep existing blue/slate tokens, white bordered cards and responsive grids. A package starts with a three-step orientation strip and a blocking correction panel for malformed vacancy identity. /responses uses existing card, status badge, native details, labelled GET filter and mailbox settings patterns. Show source account, detection date and original-mail link. Never imply that an example is a real result or that classification guarantees a job outcome.
