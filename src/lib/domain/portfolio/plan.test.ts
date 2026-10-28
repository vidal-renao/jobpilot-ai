import { describe, it, expect } from "vitest";
import { buildSyncPlan, hashValues, retiredPortfolioSkills, type SyncPlan, proficiencyOf, splitCertificationDetail, splitEducationDetail, type CurrentState, type WorkRow } from "./plan";
import { careerProfileSchema, type CareerLocaleData } from "@/lib/validations/portfolio";

const variant = (role: string, knowledge: { area: string; detail: string }[]) => ({ role, specialties: "S", profile: `${role} profile`, competencies: ["C1"], knowledge });
const locale = (tag: string, l: Partial<CareerLocaleData> = {}): CareerLocaleData => ({
  availability: `available-${tag}`, residency: `res-${tag}`, license: `lic-${tag}`,
  variants: {
    fullstack: variant(`Fullstack ${tag}`, [{ area: `Front ${tag}`, detail: `Next.js · React` }]),
    systems: variant(`Soporte IT y Sistemas ${tag}`, [{ area: `Net ${tag}`, detail: `VLAN · Printers ${tag}` }]),
  },
  experience: [
    { id: "lutelco-2021", title: `Support ${tag}`, company: "Lutelco Instalaciones SL", location: "Zaragoza", period: "2021 – 2023", highlights: [`h1 ${tag}`, `h2 ${tag}`] },
    { id: "sprinet-2016", title: `Tech ${tag}`, company: "SPRINET", location: "Zaragoza", period: "Feb – Aug 2016", highlights: [`s1 ${tag}`] },
  ],
  education: [{ id: "dai-2011", title: `Diploma ${tag} (DAI)`, detail: `IES Pablo Serrano · Zaragoza · ${tag} 2011` }],
  certifications: [{ id: "ccna", title: `CCNA ${tag}`, detail: `Cisco · CCNA Discovery · 2013 ${tag} 2017` }],
  languages: [{ id: "de", name: `Deutsch-${tag}`, level: "B2" }, { id: "es", name: `Spanish-${tag}`, level: tag === "es" ? "Lengua materna" : "Mother tongue" }],
  ...l,
});
const portfolio = (es = locale("es")) => careerProfileSchema.parse({ schemaVersion: 1, name: "V", photoPath: "/Photo.jpg", contentHash: "a".repeat(64), locales: { es, de: locale("de"), en: locale("en") } });
const T0 = "2026-09-26T10:20:28.929Z";
const keyed = { external_key: null, external_hash: null, created_at: T0, updated_at: T0, deleted_at: null };
const empty = (): CurrentState => ({ work: [], education: [], certifications: [], languages: [], profiles: [], skills: [] });
let n = 0;
const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const plan = (state: CurrentState, p = portfolio()) => buildSyncPlan(p, state, "https://portfolio.example", "https://portfolio.example/api/career-profile", newId);

describe("own projects without an employer", () => {
  it("accepts an experience with an empty company and syncs it as stated", () => {
    const own = { id: "freelance-2025", title: "Proyectos IT propios", company: "", location: "Suiza", period: "2025 – Actualidad", highlights: ["Helpdesk"] };
    const withOwn = (tag: string, title: string) => locale(tag, { experience: [{ ...own, title }, ...locale(tag).experience] });
    const p = careerProfileSchema.parse({ schemaVersion: 1, name: "V", photoPath: "/Photo.jpg", contentHash: "a".repeat(64), locales: { es: withOwn("es", "Proyectos IT propios"), de: withOwn("de", "Eigene IT-Projekte"), en: withOwn("en", "Own IT projects") } });
    const result = plan(empty(), p);
    expect(result.work[0]).toMatchObject({ external_key: "freelance-2025", values: { company: "", title: "Proyectos IT propios" } });
  });
});

describe("portfolio detail parsers (no inference)", () => {
  it("splits education and certification details deterministically", () => {
    expect(splitEducationDetail("IES Pablo Serrano · Zaragoza · 2011")).toEqual({ institution: "IES Pablo Serrano", description: "Zaragoza · 2011" });
    expect(splitEducationDetail("Finalizado en 2014")).toEqual({ institution: null, description: "Finalizado en 2014" });
    expect(splitCertificationDetail("BIG School · MoureDev · 2026")).toEqual({ issuing_organization: "BIG School · MoureDev", issue_date_label: "2026" });
    expect(splitCertificationDetail("Cisco Networking Academy")).toEqual({ issuing_organization: "Cisco Networking Academy", issue_date_label: null });
    expect(proficiencyOf("C1 — Negociación")).toBe("C1");
    expect(proficiencyOf("Muttersprache")).toBe("native");
    expect(proficiencyOf("fluent")).toBeNull();
  });
});

describe("buildSyncPlan", () => {
  it("inserts everything on an empty profile, with de/en translations and selections for mapped profiles", () => {
    const state = empty();
    state.profiles = [{ id: "p-full", name: "Fullstack & AI", target_role: "Fullstack es", summary: null, ...keyed }, { id: "p-sys", name: "IT Systems", target_role: "Ingeniero de Sistemas TI", summary: null, ...keyed }];
    const result = plan(state);
    expect(result.work.map((op) => [op.external_key, op.insert])).toEqual([["lutelco-2021", true], ["sprinet-2016", true]]);
    expect(result.work[0].values).toMatchObject({ title: "Support es", achievements: ["h1 es", "h2 es"], period_label: "2021 – 2023" });
    expect(result.education[0].values).toMatchObject({ degree: "Diploma es (DAI)", institution: "IES Pablo Serrano" });
    expect(result.languages.map((op) => op.values.proficiency)).toEqual(["B2", "native"]);
    const de = result.translations.find((t) => t.record_table === "master_work_experiences" && t.locale === "de" && t.record_id === result.work[0].id);
    expect(de?.fields).toMatchObject({ title: "Support de", achievements: ["h1 de", "h2 de"] });
    expect(result.profiles.map((p) => [p.id, p.external_key, p.write_values])).toEqual([["p-full", "fullstack", true], ["p-sys", "systems", true]]);
    const sysEs = result.translations.find((t) => t.record_table === "professional_profiles" && t.record_id === "p-sys" && t.locale === "es");
    expect(sysEs?.fields).toMatchObject({ residency: "res-es", license: "lic-es", availability: "available-es" });
    expect(result.translations.find((t) => t.record_table === "professional_profiles" && t.record_id === "p-full" && t.locale === "es")?.fields).not.toHaveProperty("residency");
    expect(result.skills.map((s) => s.values.display_name)).toEqual(["Next.js", "React", "VLAN", "Printers es"]);
    const printers = result.skills[3];
    expect(result.translations.find((t) => t.record_id === printers.id && t.locale === "de")?.fields).toEqual({ display_name: "Printers de", category: "Net de" });
    expect(result.selections.filter((s) => s.profile_id === "p-sys" && s.kind === "work").map((s) => s.display_order)).toEqual([0, 1]);
    expect(result.photo_url).toBe("https://portfolio.example/Photo.jpg");
    expect(result.link.report).toMatchObject({ added: 6, updated: 2, conflicts: [], unmappedVariants: [] });
  });

  it("adopts untouched imported rows by company + first year and rewrites them; edited rows become conflicts", () => {
    const state = empty();
    const imported: WorkRow = { id: "w-lut", company: "Lutelco Facilities", title: "Old title", location: null, period_label: "2021 – julio de 2023", start_date: null, end_date: null, description: "old", achievements: [], ...keyed };
    const edited: WorkRow = { id: "w-spr", company: "Sprinet SA", title: "Mine", location: null, period_label: "2016", start_date: null, end_date: null, description: "edited", achievements: [], ...keyed, updated_at: "2026-10-01T00:00:00Z" };
    state.work = [imported, edited];
    const result = plan(state);
    expect(result.work[0]).toMatchObject({ id: "w-lut", insert: false, write_values: true, external_key: "lutelco-2021" });
    expect(result.work[1]).toMatchObject({ id: "w-spr", insert: false, write_values: false, external_hash: null });
    expect(result.link.report.conflicts).toEqual([{ kind: "Experiencia", label: "Tech es · SPRINET" }]);
  });

  it("rewrites a keyed row only while it equals the last synced values, and is idempotent", () => {
    const first = plan(empty());
    const op = first.work[0];
    const synced: WorkRow = { id: op.id, ...(op.values as Omit<WorkRow, keyof typeof keyed | "id">), ...keyed, external_key: op.external_key, external_hash: op.external_hash, updated_at: "2026-10-02T00:00:00Z" };
    const state = empty();
    state.work = [synced];
    // Same portfolio again: nothing to write for that row.
    expect(plan(state).work.find((o) => o.id === op.id)).toBeUndefined();
    // Portfolio changed, row untouched since last sync: rewritten.
    const changed = portfolio(locale("es", { experience: [{ ...locale("es").experience[0], title: "New title" }] }));
    expect(plan(state, changed).work[0]).toMatchObject({ id: op.id, write_values: true, external_hash: hashValues({ ...op.values, title: "New title" }) });
    // User edited the row in the app: the sync keeps it and reports a conflict.
    state.work = [{ ...synced, title: "My own title" }];
    const kept = plan(state, changed);
    expect(kept.work[0]).toMatchObject({ id: op.id, write_values: false, external_hash: null });
    expect(kept.link.report.conflicts[0].kind).toBe("Experiencia");
  });

  it("never re-adds an item the user deleted in the app and reports items gone from the portfolio", () => {
    const state = empty();
    state.work = [
      { id: "gone", company: "Lutelco", title: "x", location: null, period_label: "2021", start_date: null, end_date: null, description: null, achievements: [], ...keyed, external_key: "lutelco-2021", external_hash: "b".repeat(64), deleted_at: "2026-10-05T00:00:00Z" },
      { id: "old", company: "Deinta", title: "Old job", location: null, period_label: "2013", start_date: null, end_date: null, description: null, achievements: [], ...keyed, external_key: "deinta-2013", external_hash: "c".repeat(64) },
    ];
    const result = plan(state);
    expect(result.work.map((op) => op.external_key)).toEqual(["sprinet-2016"]);
    expect(result.link.report.dismissed).toBe(1);
    expect(result.link.report.removed).toEqual([{ kind: "Experiencia", label: "Old job · Deinta" }]);
  });

  it("reuses existing skills and reports variants without a profile instead of creating one", () => {
    const state = empty();
    state.skills = [{ id: "s-react", normalized_name: "react" }];
    const result = plan(state);
    expect(result.skills.map((s) => s.values.display_name)).not.toContain("React");
    expect(result.link.report.unmappedVariants).toEqual(["fullstack", "systems"]);
    expect(result.selections).toEqual([]);
  });

  it("carries the portfolio's availability and commitment line verbatim into the profile translations", () => {
    const state = empty();
    state.profiles = [{ id: "p-sys", name: "IT Systems", target_role: "Ingeniero de Sistemas TI", summary: null, ...keyed }];
    const p = careerProfileSchema.parse({
      schemaVersion: 1, name: "V", photoPath: "/Photo.jpg", contentHash: "b".repeat(64),
      workPreferences: { seeksPermanent: true, openToOnCall: true, openToTravel: false, flexibleHours: true, openToRelocation: false },
      locales: { es: locale("es"), de: locale("de", { availability: "Sofort verfügbar · Gesucht: Festanstellung 80–100 %", commitment: "Bereit für Pikett" }), en: locale("en") },
    });
    expect(p.workPreferences?.openToTravel).toBe(false);
    const de = plan(state, p).translations.find((t) => t.record_table === "professional_profiles" && t.locale === "de");
    expect(de?.fields).toMatchObject({ availability: "Sofort verfügbar · Gesucht: Festanstellung 80–100 %", commitment: "Bereit für Pikett" });
    const es = plan(state, p).translations.find((t) => t.record_table === "professional_profiles" && t.locale === "es");
    expect(es?.fields).not.toHaveProperty("commitment");
  });
});

describe("retiredPortfolioSkills", () => {
  const planWith = (selections: SyncPlan["selections"]): SyncPlan => ({
    work: [], education: [], certifications: [], languages: [], skills: [], profiles: [], selections, translations: [], photo_url: null,
    link: { source_url: "https://example.test/api/career-profile", content_hash: "h", report: { added: 0, updated: 0, unchanged: 0, translations: 0, skillsAdded: 0, conflicts: [], removed: [], unmappedVariants: [], dismissed: 0 } },
  });
  it("switches off, per mapped profile, the portfolio skills its variant no longer lists", () => {
    const plan = planWith([
      { kind: "skills", profile_id: "it", master_id: "azure-ad-intune", display_order: 0 },
      { kind: "skills", profile_id: "it", master_id: "defender", display_order: 1 },
      { kind: "work", profile_id: "it", master_id: "lutelco", display_order: 0 },
    ]);
    expect(retiredPortfolioSkills(plan, ["azure-ad-intune", "defender", "lab-intune"])).toEqual([{ profile_id: "it", master_id: "lab-intune" }]);
  });
  it("touches no profile the plan does not map", () => {
    expect(retiredPortfolioSkills(planWith([]), ["a", "b"])).toEqual([]);
  });
});
