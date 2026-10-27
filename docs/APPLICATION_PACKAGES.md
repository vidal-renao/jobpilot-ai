# Prepare application & daily approval inbox

From any matching job: **«Preparar candidatura»** builds a CV and a cover letter in the job's language,
from the user's own Master Career Profile and its portfolio translations. The **Bandeja** (`/applications/inbox`)
lists new matches and drafts awaiting a decision. **Nothing is ever sent automatically.** The «Enviar candidatura»
panel offers two explicit channels:

- **Enviar por correo** (opt-in, 2026-10-17): from a mailbox connected with `Mail.Send` (`mail_connections.can_send`),
  the user reviews sender, recipient (prefilled only when the posting states an address), subject, a short cover
  e-mail generated from the letter's salutation and CV contact data, and the attachments (letter + CV PDF), then
  confirms «Enviar ahora». `sendApplicationEmail` (`src/lib/domain/applications/send.ts`) refuses decided packages
  and already-applied jobs, sends via Graph `sendMail` (saved to Sent Items) and only then records the package as
  sent (status «Aplicado», date, 7-day follow-up) plus a note. A failed send records nothing.
- **Web del empleador**: «Aplicar en la web del empleador ↗» opens the offer; «¿Has enviado ya la candidatura?»
  appears only afterwards (or via «la enviaste por otra vía») and records it on confirmation.

```mermaid
flowchart LR
  J["Job (RLS-visible)"] --> L["detectJobLanguage<br/>(m/w/d), function words → de/en/fr"]
  L --> P["Best owned profile<br/>(explainable match)"]
  P --> CV["buildApplicationCv<br/>master rows + master_translations"]
  CV --> LE["buildLetter<br/>fixed DE/EN/ES templates"]
  CV --> S[("cvs (application-v2, immutable)")]
  LE --> AP[("application_packages<br/>draft → sent | discarded")]
  AP --> D["PDF / DOCX<br/>/api/packages/:id/:doc"]
  AP -->|"user confirms"| A[("applications: applied + follow-up 7 d")]
```

## Truthfulness rules

- No AI, no translation at generation time. DE/EN text comes from `master_translations` (portfolio sync or manual); a missing translation falls back to the master text **and is listed under «Revisa antes de enviar»**.
- The letter only states: the job title (gender markers and workload removed), the profile's role, the most relevant experience (by literal skill mentions; "most recently" only if it is the latest role; freelance phrased as such) with two of its own bullet points, the skills that literally match the ad, languages and availability.
- French and Italian ads get English documents (the portfolio has no FR/IT version). Without text signals the language comes from the location (Ticino → IT, Romandie → FR) and then from English-only job titles.
- Salutation: personal ("Sehr geehrte Frau Muster") when the contact person is known — explicitly named in the ad text or entered by the user on the package page — otherwise the generic formula.
- "Ihre Kontakte" blocks ("Bei Fragen zur Bewerbung" / "Bei Fragen zur Stelle", also EN/FR equivalents) are read as name → role → phone, with or without the original line breaks. The letter goes to the application contact (HR); a different position contact is stored as `contact.jobContact` (name, role, phone) and shown on the add-job form and package page for a call before applying. A role line ("HR Bereichsverantwortliche", "ICT Manager Infrastruktur") is never taken as a person; the salutation gender comes only from a title (Frau/Herr) or an explicitly gendered German job title on its own line ("-verantwortliche", "-in"), otherwise it stays neutral. Role and phone are stored only as written in the ad; nothing is looked up.
- Address: a P.O. box ("Postfach 599") between street and postal code is kept as its own recipient line. Image alt text copied with a portal page ("Company logo for, X.") is never the title; it may give the employer name.
- Letter v2: role-specific opening (ai / software / systems / general, stable per job; no stock formulas such as «mit grossem Interesse»; only facts: position, company, own products in production), the ad's matched skills, two of the user's own achievements chosen by skill and role relevance, up to two further fitting competencies that do not repeat the skills, own products in production, languages (passive understanding stated as such, e.g. Italian/Portuguese via Spanish) and availability.
- Letter v3 (2026-10-18): stronger structure. A self-employed user who ticked «Busco un puesto fijo» states the move to a permanent position (also when an earlier employer is cited); a commitment paragraph lists only what the user ticked in «Disponibilidad y compromiso» (on-call/Pikett, travel, flexible hours, relocation), naming first what the ad itself asks for; the language marked as used daily gets one sentence (used daily, communicates well, keeps learning); firmer closing. Fixes: empty brackets in subjects ("Software Tester ( )") and matched skills in the ad's spelling (Node.js, CI/CD instead of nodejs, ci cd).

## Job-focused CV (`relevance.ts`)

The CV only carries what supports the application (role family from the job title and the ad's skills: ai / software / systems / general; the CV and the letter use the same family):
- Experiences relevant to the job keep only their relevant achievements; other IT roles and non-IT work from the last 5 years stay as a single line (no unexplained gaps); older unrelated roles are left out.
- Technical skills, competencies and certifications: only relevant lines. Education and languages always stay.
- AI jobs (AI in the title or among the ad's skills): software work counts as relevant, network and Windows/server administration never does unless the ad names it; other IT roles appear only if recent (one line, no bullets). Subtitle items and summary clauses about systems/networks are dropped (a sentence whose first clause is off-topic goes entirely, so no fragments remain). Systems jobs keep the summary as written.
- Nothing is rewritten, lines are only kept or dropped; what was left out is listed under «Revisa antes de enviar». Non-IT or unknown roles get the full CV.
- Letterhead (PDF and DOCX): edge-to-edge corporate band like the CV (name, role, contact, photo), address block with «z. H.» / «Attn:» / «A la atención de» only when the contact person is known, date, accent subject line, signature with role and a footer with contact details.

## Job search filters

Jobs page: compatibility (matches only / ≥ 75 / ≥ 55 / all jobs), professional area (from the title), distance from a chosen town (approximate straight line, Swiss/FL gazetteer with canton-capital fallback, `places.ts`), radius, work mode (on-site / hybrid / remote), workload, sort by recency / match / distance; paginated.

## Automation

- Opening the inbox auto-prepares drafts for up to 3 fresh matches per visit (score ≥ 75, first seen ≤ 48 h) using the session user (no service role). «Preparar las 5 mejores» does the same on demand.
- Regenerating keeps a manually edited letter unless language or profile changes.

## Data & security

- `application_packages` (one per user and job): RLS owner-only; inserts/updates must reference a job the user can see (jobs RLS inside the policy), and the user's own CV and profile; `decided_at` is set iff status ≠ draft.
- `cvs.template_id = 'application-v2'` snapshots (version 2 schema); the CV studio keeps listing only `standard-v1`.
- Photo: `master_personal_info.photo_url` (filled by the portfolio sync), fetched server-side over https only, no redirects, 5 s, 2 MB, JPEG/PNG.
- Tests: `src/lib/domain/applications/builders.test.ts`, `supabase/tests/application_packages.test.sql`.
- Undo a wrong «Aplicado» (2026-10-18): «No la he enviado: volver a borrador» (two-step confirmation) reverts the package to draft and the application from `applied` to `preparing`, clearing the date and the follow-up. Refused when a real send is recorded (mailbox `sent` event or «Enviada por correo desde JobPilot» note) or the employer already answered (interview/rejected/offer). Before this fix «Volver a borrador» left the application as `applied`, so the package stayed locked.
- Employer address (2026-10-18): the letter stores `recipient` lines (street, "CH-8005 Zürich") read literally from the job location or the posting text (`addressFrom`), editable as «Dirección de la empresa»; the address block never prints "Ubicación no indicada". Pasted postings now detect a header town ("Zurich") and a stated postal address as the location. The letter names every ad skill the profile literally has (ad spelling), and the review list shows «El anuncio pide y tu perfil no incluye: …». Catalogue adds .NET and Scrum.

## Tracker (`/applications`) — 2026-10-24
- Applications are grouped by status in pipeline order (Preparando → Aplicado → Entrevista → Oferta → Rechazado;
  any other status after). Each group is a collapsible section, closed by default, opened with its «+» button
  (`aria-expanded`); «Abrir todo / Cerrar todo» toggles every section. The open sections are remembered per
  browser in `localStorage` (`jobpilot.applications.open`) — a convenience only, the page works without it.
- Multi-select delete: a checkbox per card and one per section (select all in that status), then a confirmation
  bar. `deleteOwnApplications` (`src/lib/domain/applications/index.ts`) removes the caller's `applications` rows
  (any status, ≤ 100 per request) and the private `notes` of those jobs; the job, documents and any
  application package stay. RLS (`applications_delete_own`, notes owner policy) restricts both deletes to
  `user_id = auth.uid()`. The confirmation names how many already-sent applications lose their date and status.
- Tests: `src/components/features/applications/applications-tracker.test.tsx`, `src/lib/domain/applications/delete.test.ts`.

## Precise documents for the posting — 2026-10-25
Deterministic (no AI): only the user's facts, kept, dropped or reordered by what the ad asks for.
- **Posting text first:** preparing one of the user's own jobs known only from an alert (no description, fewer
  than 3 skills) is refused with `NEEDS_POSTING`; the radar opens the paste box («Verificar encaje») and
  prepares the application right after the text is stored.
- **CV:** roles of another field and roles that ended more than 12 years ago are left out unless the ad names
  their skills (recent roles always stay; recent non-IT work keeps its one explaining line). Technical groups
  with the same area are merged, items are not repeated, groups the ad talks about come first. Passive
  languages only when the ad names them; GitHub only for development roles; the town without the country.
- **Seeking a permanent position** (stated in the portfolio): the current role keeps exactly the title,
  company and availability the portfolio states («Eigene IT-Projekte & Freelance», «Sofort verfügbar ·
  Gesucht: Festanstellung 80–100 %»); for support/systems postings its product list keeps only helpdesk/
  ticket products. Portfolio, CV and letter share one source: the generator filters and orders, it never
  relabels or adds a fact (2026-10-25, replaces the in-code «Eigene IT-Projekte»/«80–100 %» texts).
- **Letter:** evidence = the two experiences that best match the ad's skills and wording (own projects are
  not the lead evidence for a permanent position), with three achievements; competencies by headline only;
  own products only of the role's field. Commitment names only what the ad asks for (on-call, travel,
  shifts, relocation) and answers mandatory requirements the CV can prove: driving licence (from the
  profile) and «vergleichbar mit … EFZ» (from the education entry). No freelance sentence for a user
  seeking a permanent position.
- **Project / fixed-term postings (2026-10-28):** when the ad describes a project or fixed-term engagement
  ("12-monatiges Projekt", hourly rate, befristet, temporary), the permanent-position paragraph is replaced by
  «Für einen Projekteinsatz von N Monaten bin ich offen und kann sofort starten» (`projectEngagement`;
  "unbefristet" does not count). The letter cites at most two achievements (one per experience when two are cited).
  For such postings the CV header keeps only the availability («Sofort verfügbar») and drops «Gesucht: Festanstellung …»
  (`forEngagement`); language competencies («Dreisprachiger Support») are never listed as fields of practice.

## Same facts as the portfolio — 2026-10-26

The portfolio, the CV and the letter state exactly the same facts. The generator selects and orders whole
portfolio lines; it never rewrites, shortens or adds to them.

- The own-projects role is recognised by its title («Eigene IT-Projekte» / «Own IT projects» / «Proyectos IT
  propios») even without an employer; for support/systems postings its product-list bullet is left out whole
  instead of being cut down to some products.
- Support/systems letters quote the own-projects helpdesk bullet verbatim («Aus meinen eigenen IT-Projekten:
  – …»); the former fixed sentence about SLA logic, roles and a knowledge base is gone.
- The own-role sentence uses the portfolio title as is («Meine aktuelle Tätigkeit: …»), with no freelance label.
- Portfolio sync accepts an experience without an employer (own projects); validation of manual entries is unchanged.
- German and English portfolio labels count like the Spanish ones in matching («M365 Admin Center» → Microsoft 365,
  «Drucker & Peripherie» → printers/peripherals, «Entra ID und Intune (Praxislabor)» → Entra ID, Intune).
- Long letters switch to a slightly tighter PDF layout (`letterDensity`) so the closing never spills onto a
  second page.

## What the posting states — 2026-10-27

`posting-requirements.ts`. Deterministic: these rules only warn («Revisa antes de enviar») or select existing
portfolio facts; nothing is claimed on the user's behalf.

- **Contract type:** a fixed-term ad («befristet», «temporary», «für 12 Monate»; never «unbefristet») or a
  part-time one (workload maximum below 80 %, «Teilzeit», «part-time») gets no permanent-position paragraph, and
  the CV drops the availability segment about a permanent / 80–100 % search (segments are kept or dropped
  whole: «Sofort verfügbar»). The review list says so and asks the user; phrases such as «open to extension»
  or «open to a higher workload» must first be added to the portfolio.
- **Languages:** languages the ad asks for with a level (CEFR or words: «fliessend» ≈ C1, «gute Kenntnisse»
  ≈ B2, «native»…; «von Vorteil» = optional) are compared with the portfolio; a lower level produces a review
  line quoting the portfolio's own wording. The letter states passive languages with the portfolio's level
  text («Italian and Portuguese: Passive understanding (via Spanish).»), never «understand … well».
- **Environment:** a sector the ad names (banking/insurance, pharma, health, telecom, public sector, retail,
  logistics) keeps the role that literally states it in the CV and cites it in the letter after the
  best-matching role (e.g. Nationale Nederlanden Bank for a bank). «Datenbank» is not a bank.
- **Unscored tools:** a closed list (imaging/OS deployment, MDT, USMT, SCCM/MECM, asset management/CMDB,
  antivirus/endpoint protection, Citrix, SAP, VoIP, Jamf, Relution, software distribution, Veeam) is
  reported as «solo aviso» when the profile text does not mention it. It never changes the match score or
  the skills the letter names.
- **Casing:** portfolio competencies are quoted whole after a colon in English and Spanish letters
  («…experience in these areas: Trilingual support; …»), and the detector's common-noun labels stay lower
  case inside a sentence («Windows clients, peripherals and printers»).
- Tests: `src/lib/domain/applications/posting-requirements.test.ts`.
