# Matching v3 — both profiles, no inflated scores (2026-10-18)

Deterministic and explainable (`src/lib/domain/matching/profile-match.ts`). No LLM, no hiring probability.

## Why v3
An Indeed alert with no description (Auterion "Fullstack Web Developer", Zürich) showed **83 %**: v2 gave
alerts without listed skills a *role-only* base score (75) plus the Swiss location bonus. 1 337 of 1 893 fresh
jobs had no skills, so most percentages measured nothing. Only the active profile was evaluated.

## Rules
1. **Every owned profile is evaluated** (`getMatchCandidates` → `bestProfileMatch`). The card shows the best
   match and the profile that produced it (`Perfil: IT Systems`). Order: verified beats unverified, then the
   higher score, ties keep the default profile. The same rule chooses the profile when a package is prepared.
2. **Gates (any failure → not compatible, the job only appears under «Todas las ofertas»):**
   - role group of the profile target (software → software/AI; systems → systems/network/cloud);
     sales roles and "software" used as a qualifier ("Asset Management Software") are not development;
   - no training places (intern, Praktikum, Werkstudent, graduate…) and no lead/staff/manager/architect
     tracks unless the profile target says so; no designer roles;
   - no defining technology in the title that the profile lacks (Java, Go, C++, Python, Kubernetes, Citrix,
     embedded, SAP…; full list `TITLE_SPECIALISMS`);
   - location workable from Basel: CH/FL, unknown, or remote open to EMEA/Europe/worldwide. A named place
     outside CH/FL (country, large city, or a town already seen in alerts) is excluded. Unknown towns stay
     unknown and are not scored.
   - when the posting lists skills: at least one overlap (and a development skill for software roles).
3. **Score only with evidence:** ≥ 3 listed skills → `coverage × 0.7 + location × 0.3` (location omitted when
   unknown). Fewer → **«Por verificar»**: grey flag, no percentage, sorted after verified jobs, never
   auto-prepared in the inbox.
4. **Grouped profile labels** count as the skills they name only (`DNS/DHCP`, `Exchange/Outlook`,
   `Windows 10/11`, `Entra ID e Intune (laboratorio propio)`, `Centro de administración M365`).
5. **Fallback profile:** when no profile passes the gates (a posting with too little text), the package uses
   the profile whose role family matches the title (`profileForTitle`: support/M365/workplace → IT Systems,
   developer roles → Fullstack) before falling back to the default profile.
6. **Skill detection** (`detectSkills`, shared by feeds, alerts, links and pasted text): ordinary words are not
   skills — `Teams`, `Exchange`, `REST` and `React` need their technical form (Microsoft Teams, Exchange Online,
   REST/RESTful, React not followed by "to/quickly"). `M365`/`Office 365` count as Microsoft 365, `SLA` only in
   upper case, and generic "Ticket Systeme"/"ticketing system" count as ITSM.
7. **Pasted postings:** pay lines ("CHF 40 - CHF 55 an hour") are never the title or the company; a header line
   "Hirex GmbH - Basel, BS" is split into employer and workplace.
6. **Workplace phrases** (2026-10-23, closed list `PHRASE_SKILLS`): postings write some workplace skills inside
   sentences. Only these are read, each in the posting's own language so the letter quotes it:
   `Windows-Arbeitsplätze/-Clients` → «Windows-Clients» / «Windows clients» (= profile `Windows 10`, `Windows 11`,
   `Windows 10/11`); `Peripherie(geräte)` / `peripherals` (= profile `Impresoras y periféricos`);
   `Drucker` / `printers` (same profile label); `Hardware` is a plain catalogue skill. Equivalences live in
   `canonicalSkill` and `EVIDENCE_EXPANSIONS`; anything outside this list stays a literal match and a missing
   profile skill stays a gap — nothing is inferred from related skills.
7. **Apple endpoints** (2026-10-25, revised 2026-10-26): `iOS` joined the catalogue (`macOS`, `Jamf` already there).
   macOS/iOS experience never counts as an MDM tool (`Jamf`, `Relution`): a posting that asks for one shows it as a gap
   unless the profile names that tool itself.

## «Verificar encaje»
For the user's **own** jobs (alerts, links, manual entries) a «Por verificar» card offers a paste box. The text
must contain most words of the saved title (guard against the wrong posting). The catalogue skills it names,
a summary, a labelled workplace («Anstellungsort») and the employer address stated in the text are stored through `jobpilot.enrich_user_job` (owner = `auth.uid()`, SECURITY DEFINER, no
service role). Deterministic extraction, not AI: nothing goes to `ai_suggestions` and master data is untouched.
Shared catalogue jobs only show a hint to open the offer.

## Profiles (data, 2026-10-18)
Skill selections were aligned with the portfolio variants via `pp_skills.include` (the portfolio sync preserves
`include=false`). Fullstack & AI: development, data, AI, delivery (+ Azure, CI/CD, Linux, Jira). IT Systems:
the portfolio's IT-support list plus the sysadmin facts stated in the portfolio (Microsoft 365, Linux, VMware,
Firewall, ITSM, Azure, CCNA). See `PROJECT_STATUS.md` for the exact split.
