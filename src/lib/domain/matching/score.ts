export interface SkillEvidence { id: string; display_name: string }

const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");

/** Literal skill coverage, not a prediction of employability. No inferred aliases. */
export function skillCoverage(required: string[], evidence: SkillEvidence[]) {
  const requirements = [...new Map(required.filter((s) => s.trim()).map((s) => [normalize(s), s])).values()];
  if (!requirements.length || !evidence.length) return null;
  const byName = new Map(evidence.map((skill) => [normalize(skill.display_name), skill]));
  const matched = requirements.flatMap((name) => {
    const skill = byName.get(normalize(name));
    return skill ? [{ requirement: name, masterSkillId: skill.id }] : [];
  });
  const gaps = requirements.filter((name) => !byName.has(normalize(name)));
  return {
    match_score: Math.round(matched.length / requirements.length * 100),
    recommendation: "Coincidencia de habilidades",
    why_match: `${matched.length} de ${requirements.length} habilidades coinciden literalmente con las seleccionadas en tu perfil. No evalúa experiencia, idiomas ni probabilidad de contratación.`,
    gaps,
    evidence: matched,
  };
}
