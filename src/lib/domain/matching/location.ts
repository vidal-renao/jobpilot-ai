import { normalizeText } from "@/lib/catalogue/roles";

const CH_PLACES = ["zurich","basel","bern","geneve","geneva","genf","lausanne","luzern","lucerne","st gallen","winterthur","chur","zug","aarau","baden","olten","solothurn","schaffhausen","fribourg","freiburg","neuchatel","sion","lugano","bellinzona","thun","biel","bienne","bulach","allschwil","pratteln","liestal","muttenz","rotkreuz","visp","davos","landquart","wil","frauenfeld","kreuzlingen","rapperswil","uster","dubendorf","kloten","opfikon","wallisellen","schlieren","dietikon","reinach","rheinfelden","sargans","buchs","schweiz","switzerland","suisse","svizzera"];
const LI_PLACES = ["liechtenstein","vaduz","schaan","eschen","balzers","triesen","ruggell","mauren"];
const CANTONS = ["zh","be","lu","ur","sz","ow","nw","gl","zg","fr","so","bs","bl","sh","ar","ai","sg","gr","ag","tg","ti","vd","vs","ne","ge","ju"];

export interface LocationFit { score: number; label: string }

/** Deterministic CH/FL detection from the location text the source published. Unknown stays unknown. */
export function locationFit(location: string | null | undefined): LocationFit | null {
  if (!location || /not specified|nicht angegeben|no indicada/i.test(location)) return null;
  const text = ` ${normalizeText(location)} `;
  if (LI_PLACES.some((p) => text.includes(` ${p} `))) return { score: 100, label: "Liechtenstein" };
  if (CH_PLACES.some((p) => text.includes(` ${p} `)) || CANTONS.some((c) => new RegExp(`(^| )${c}( |$)`).test(text.trim()) && /,|\b\d{4}\b/.test(location)) || /\b[1-9]\d{3}\s+\p{Lu}/u.test(location)) {
    return { score: 100, label: "Suiza" };
  }
  if (/\b(remote|hybrid|emea|europe|europa|dach)\b/.test(text)) return { score: 50, label: "Remoto / Europa" };
  return { score: 20, label: "Fuera de Suiza" };
}
