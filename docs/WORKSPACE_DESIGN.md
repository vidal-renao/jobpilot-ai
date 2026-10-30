# Candidate portal navigation — September 2026

Requested reference: BeOne / Workday Candidate Home. This decision supersedes the desktop sidebar described in DESIGN_NORMALIZATION_PLAN.md, while preserving routes and mobile functional parity.

## Design direction

Palette: white #ffffff (header/cards), mist #f3f5f7 (workspace), ink #0f172a (titles), blue #0058be (brand/active navigation), slate #64748b (supporting copy), line #e2e8f0 (dividers). Existing Geist headline and Inter body fonts are retained; the wordmark and greeting use restrained display sizing. No copied BeOne logo or brand assets.

Layout:
```
[ JP JobPilot AI / Tu espacio profesional ] [ Ayuda | Ajustes | Cuenta ]
[ Mi espacio | Buscar ofertas | Candidaturas | Avisos | Documentos | Mi perfil ] [ Perfil activo ]
[ Saludo y buscar ofertas                                                 ]
[ Mis tareas: seguimientos vencidos/hoy + accesos a perfiles, CVs, candidaturas ]
[ Indicadores ]
[ Ofertas según habilidades                      ] [ Fuentes y fechas    ]
```

Signature: a clear two-level full-width header, with the professional-profile selector attached to the navigation so users always know which version drives matching. The existing large dark gradient dashboard hero was removed after comparing it with the quiet, candidate-focused reference. Mobile retains five bottom destinations and exposes Avisos, Documentos, Ayuda and Ajustes through Más. Native profile selection, a skip link and keyboard-accessible account disclosure are supported.

## Functional boundaries

Avisos reads only the authenticated user's saved follow-up dates. It distinguishes past/today/future using the user's saved timezone, excludes closed applications, and links to the existing editor. It sends no email, browser notification or employer message. It does not imply an automatic vacancy-alert service. No new database table or migration is needed; existing RLS and explicit ownership filters are preserved. Candidate Home uses the owned master profile name and the same reminder rules. Empty states give usable actions rather than simulated tasks or counts.

## Verification

Navigation destination parity; follow-up timezone and status tests; keyboard account disclosure and profile selection tests; full lint, type check, unit suite and production build. Desktop/mobile browser verification after deployment. The independent pending PDF entry-pagination and timezone refinements are retained in this release.

## Revised candidate journey (2026-10-30)
Home → job radar → application preparation → tracker → /responses. Home reminders and response cards link to /applications?application=<job UUID>; the tracker opens the corresponding status group and scrolls to that application. Sent tracker records override stale draft package labels in the preparation inbox. Exact canonical vacancy URLs are deduplicated for display without deleting stored history. Radar counts are explicitly scoped to that radar. Missing calculated matches are labelled pending analysis, not compatible.
