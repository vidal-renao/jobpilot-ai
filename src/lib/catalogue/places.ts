import { normalizeText } from "./roles";

/**
 * Swiss + Liechtenstein gazetteer (WGS84, town centre) for approximate straight-line distances.
 * A location that names no known place falls back to its canton capital; anything else stays unknown.
 */
export interface Place { name: string; lat: number; lon: number; aliases?: string[] }

export const CANTON_CAPITALS: Record<string, Place> = {
  ZH: { name: "Zürich", lat: 47.3769, lon: 8.5417 }, BE: { name: "Bern", lat: 46.948, lon: 7.4474 }, LU: { name: "Luzern", lat: 47.0502, lon: 8.3093 },
  UR: { name: "Altdorf", lat: 46.8804, lon: 8.6444 }, SZ: { name: "Schwyz", lat: 47.0207, lon: 8.653 }, OW: { name: "Sarnen", lat: 46.8961, lon: 8.246 },
  NW: { name: "Stans", lat: 46.958, lon: 8.366 }, GL: { name: "Glarus", lat: 47.0404, lon: 9.068 }, ZG: { name: "Zug", lat: 47.1662, lon: 8.5155 },
  FR: { name: "Fribourg", lat: 46.8065, lon: 7.162 }, SO: { name: "Solothurn", lat: 47.2088, lon: 7.5323 }, BS: { name: "Basel", lat: 47.5596, lon: 7.5886 },
  BL: { name: "Liestal", lat: 47.484, lon: 7.735 }, SH: { name: "Schaffhausen", lat: 47.697, lon: 8.634 }, AR: { name: "Herisau", lat: 47.386, lon: 9.279 },
  AI: { name: "Appenzell", lat: 47.331, lon: 9.409 }, SG: { name: "St. Gallen", lat: 47.4245, lon: 9.3767 }, GR: { name: "Chur", lat: 46.8508, lon: 9.532 },
  AG: { name: "Aarau", lat: 47.3925, lon: 8.0442 }, TG: { name: "Frauenfeld", lat: 47.558, lon: 8.898 }, TI: { name: "Bellinzona", lat: 46.1946, lon: 9.0244 },
  VD: { name: "Lausanne", lat: 46.5197, lon: 6.6323 }, VS: { name: "Sion", lat: 46.2331, lon: 7.3606 }, NE: { name: "Neuchâtel", lat: 46.99, lon: 6.9293 },
  GE: { name: "Genève", lat: 46.2044, lon: 6.1432 }, JU: { name: "Delémont", lat: 47.3649, lon: 7.3445 }, LI: { name: "Vaduz", lat: 47.141, lon: 9.5209 },
};

const TOWNS: Place[] = [
  { name: "Zürich", lat: 47.3769, lon: 8.5417, aliases: ["zurich", "zuerich", "raum zurich"] }, { name: "Basel", lat: 47.5596, lon: 7.5886, aliases: ["bale", "basilea"] },
  { name: "Bern", lat: 46.948, lon: 7.4474, aliases: ["berne"] }, { name: "Genève", lat: 46.2044, lon: 6.1432, aliases: ["geneve", "geneva", "genf", "ginebra"] },
  { name: "Lausanne", lat: 46.5197, lon: 6.6323 }, { name: "Luzern", lat: 47.0502, lon: 8.3093, aliases: ["lucerne"] }, { name: "St. Gallen", lat: 47.4245, lon: 9.3767, aliases: ["st gallen", "sankt gallen"] },
  { name: "Winterthur", lat: 47.4988, lon: 8.7237 }, { name: "Lugano", lat: 46.0037, lon: 8.9511 }, { name: "Biel/Bienne", lat: 47.1368, lon: 7.2468, aliases: ["biel", "bienne"] },
  { name: "Thun", lat: 46.758, lon: 7.628 }, { name: "Chur", lat: 46.8508, lon: 9.532 }, { name: "Zug", lat: 47.1662, lon: 8.5155 }, { name: "Aarau", lat: 47.3925, lon: 8.0442 },
  { name: "Baden", lat: 47.4733, lon: 8.3059 }, { name: "Olten", lat: 47.35, lon: 7.903 }, { name: "Solothurn", lat: 47.2088, lon: 7.5323 }, { name: "Schaffhausen", lat: 47.697, lon: 8.634 },
  { name: "Fribourg", lat: 46.8065, lon: 7.162, aliases: ["freiburg"] }, { name: "Neuchâtel", lat: 46.99, lon: 6.9293, aliases: ["neuchatel"] }, { name: "Sion", lat: 46.2331, lon: 7.3606, aliases: ["sitten"] },
  { name: "Bellinzona", lat: 46.1946, lon: 9.0244 }, { name: "Locarno", lat: 46.17, lon: 8.799 }, { name: "Mendrisio", lat: 45.87, lon: 8.981 }, { name: "Chiasso", lat: 45.832, lon: 9.031 },
  { name: "Frauenfeld", lat: 47.558, lon: 8.898 }, { name: "Liestal", lat: 47.484, lon: 7.735 }, { name: "Delémont", lat: 47.3649, lon: 7.3445, aliases: ["delemont"] },
  { name: "Zollikofen", lat: 46.999, lon: 7.458 }, { name: "Köniz", lat: 46.924, lon: 7.414, aliases: ["koniz"] }, { name: "Ittigen", lat: 46.974, lon: 7.483 }, { name: "Worb", lat: 46.93, lon: 7.563 },
  { name: "Burgdorf", lat: 47.059, lon: 7.628 }, { name: "Langenthal", lat: 47.215, lon: 7.796 }, { name: "Bubendorf", lat: 47.445, lon: 7.737 }, { name: "Münchenstein", lat: 47.518, lon: 7.617, aliases: ["munchenstein"] },
  { name: "Kaiseraugst", lat: 47.54, lon: 7.725 }, { name: "Stein AG", lat: 47.544, lon: 7.952, aliases: ["stein ag"] }, { name: "Arlesheim", lat: 47.494, lon: 7.62 }, { name: "Pratteln", lat: 47.521, lon: 7.693 },
  { name: "Muttenz", lat: 47.523, lon: 7.645 }, { name: "Allschwil", lat: 47.551, lon: 7.536 }, { name: "Reinach", lat: 47.493, lon: 7.591 }, { name: "Rheinfelden", lat: 47.554, lon: 7.794 },
  { name: "Gerlafingen", lat: 47.17, lon: 7.573 }, { name: "Grenchen", lat: 47.192, lon: 7.395 }, { name: "Zofingen", lat: 47.288, lon: 7.946 }, { name: "Lenzburg", lat: 47.388, lon: 8.18 },
  { name: "Brugg", lat: 47.481, lon: 8.208 }, { name: "Wettingen", lat: 47.466, lon: 8.327 }, { name: "Dagmersellen", lat: 47.213, lon: 7.987 }, { name: "Emmen", lat: 47.081, lon: 8.3 },
  { name: "Kriens", lat: 47.034, lon: 8.277 }, { name: "Horw", lat: 47.017, lon: 8.311 }, { name: "Rotkreuz", lat: 47.142, lon: 8.431 }, { name: "Cham", lat: 47.182, lon: 8.463 },
  { name: "Baar", lat: 47.196, lon: 8.526 }, { name: "Steinhausen", lat: 47.195, lon: 8.486 }, { name: "Pfäffikon SZ", lat: 47.201, lon: 8.778, aliases: ["pfaffikon sz"] }, { name: "Freienbach", lat: 47.205, lon: 8.758 },
  { name: "Schlieren", lat: 47.396, lon: 8.447 }, { name: "Dietikon", lat: 47.404, lon: 8.4 }, { name: "Wallisellen", lat: 47.415, lon: 8.596 }, { name: "Dübendorf", lat: 47.397, lon: 8.618, aliases: ["dubendorf"] },
  { name: "Volketswil", lat: 47.39, lon: 8.69 }, { name: "Uster", lat: 47.347, lon: 8.721 }, { name: "Kloten", lat: 47.451, lon: 8.585 }, { name: "Opfikon", lat: 47.432, lon: 8.572 },
  { name: "Glattbrugg", lat: 47.431, lon: 8.562 }, { name: "Bülach", lat: 47.522, lon: 8.54, aliases: ["bulach"] }, { name: "Regensdorf", lat: 47.434, lon: 8.469 }, { name: "Horgen", lat: 47.26, lon: 8.597 },
  { name: "Thalwil", lat: 47.292, lon: 8.564 }, { name: "Wädenswil", lat: 47.23, lon: 8.672, aliases: ["wadenswil"] }, { name: "Meilen", lat: 47.27, lon: 8.643 }, { name: "Küsnacht", lat: 47.318, lon: 8.583, aliases: ["kusnacht"] },
  { name: "Rapperswil", lat: 47.226, lon: 8.818, aliases: ["rapperswil jona"] }, { name: "Wil", lat: 47.461, lon: 9.045 }, { name: "Gossau", lat: 47.415, lon: 9.254 }, { name: "Rorschach", lat: 47.478, lon: 9.49 },
  { name: "Altstätten", lat: 47.377, lon: 9.547, aliases: ["altstatten"] }, { name: "Heerbrugg", lat: 47.41, lon: 9.627 }, { name: "Widnau", lat: 47.404, lon: 9.633 }, { name: "Haag (Rheintal)", lat: 47.21, lon: 9.489, aliases: ["haag rheintal", "haag"] },
  { name: "Buchs SG", lat: 47.166, lon: 9.472, aliases: ["buchs sg", "buchs"] }, { name: "Sargans", lat: 47.048, lon: 9.442 }, { name: "Bad Ragaz", lat: 47.004, lon: 9.502 }, { name: "Maienfeld", lat: 47.009, lon: 9.53 },
  { name: "Landquart", lat: 46.967, lon: 9.555 }, { name: "Domat/Ems", lat: 46.834, lon: 9.45, aliases: ["domat ems", "ems"] }, { name: "Thusis", lat: 46.697, lon: 9.44 }, { name: "Ilanz", lat: 46.774, lon: 9.204 },
  { name: "Davos", lat: 46.8027, lon: 9.836 }, { name: "Klosters", lat: 46.869, lon: 9.88 }, { name: "St. Moritz", lat: 46.498, lon: 9.839, aliases: ["st moritz"] }, { name: "Kreuzlingen", lat: 47.65, lon: 9.175 },
  { name: "Weinfelden", lat: 47.566, lon: 9.106 }, { name: "Amriswil", lat: 47.547, lon: 9.296 }, { name: "Arbon", lat: 47.516, lon: 9.432 }, { name: "Neuhausen", lat: 47.683, lon: 8.617 },
  { name: "Herisau", lat: 47.386, lon: 9.279 }, { name: "Glarus", lat: 47.0404, lon: 9.068 }, { name: "Schwyz", lat: 47.0207, lon: 8.653 }, { name: "Altdorf", lat: 46.8804, lon: 8.6444 },
  { name: "Visp", lat: 46.293, lon: 7.882 }, { name: "Brig", lat: 46.316, lon: 7.987 }, { name: "Sierre", lat: 46.292, lon: 7.535 }, { name: "Martigny", lat: 46.102, lon: 7.072 },
  { name: "Monthey", lat: 46.255, lon: 6.954 }, { name: "Yverdon-les-Bains", lat: 46.7785, lon: 6.641, aliases: ["yverdon"] }, { name: "Montreux", lat: 46.4312, lon: 6.9107 }, { name: "Vevey", lat: 46.4628, lon: 6.8419 },
  { name: "Nyon", lat: 46.3832, lon: 6.2396 }, { name: "Morges", lat: 46.511, lon: 6.499 }, { name: "Renens", lat: 46.539, lon: 6.588 }, { name: "La Chaux-de-Fonds", lat: 47.099, lon: 6.829, aliases: ["la chaux de fonds"] },
  { name: "Vaduz", lat: 47.141, lon: 9.5209 }, { name: "Schaan", lat: 47.165, lon: 9.509 }, { name: "Eschen", lat: 47.21, lon: 9.522 }, { name: "Balzers", lat: 47.066, lon: 9.503 },
  { name: "Triesen", lat: 47.106, lon: 9.528 }, { name: "Gamprin-Bendern", lat: 47.213, lon: 9.507, aliases: ["gamprin bendern", "gamprin", "bendern"] }, { name: "Ruggell", lat: 47.238, lon: 9.525 }, { name: "Mauren", lat: 47.218, lon: 9.544 },
];

const INDEX = TOWNS.flatMap((place) => [normalizeText(place.name), ...(place.aliases ?? [])].map((key) => ({ key, place })))
  .sort((a, b) => b.key.length - a.key.length);

/** Places offered as a search origin, alphabetical. */
export const ORIGIN_PLACES = [...TOWNS].sort((a, b) => a.name.localeCompare(b.name, "de"));

/** Coordinates for a published location ("Zollikofen, BE", "Raum Zürich", "Vaduz, LI"); null when unknown or remote. */
export function placeOf(location: string | null | undefined): Place | null {
  if (!location || /remote|home based|homeoffice|not specified|nicht angegeben|no indicada/i.test(location)) return null;
  const text = ` ${normalizeText(location)} `;
  const town = INDEX.find(({ key }) => text.includes(` ${key} `));
  if (town) return town.place;
  const canton = location.match(/(?:^|[\s,])([A-Z]{2})\s*$/)?.[1];
  return canton && CANTON_CAPITALS[canton] ? CANTON_CAPITALS[canton] : null;
}

/** Great-circle distance in km (straight line, not driving distance). */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)));
}

export type WorkMode = "remote" | "hybrid" | "onsite" | "unknown";
/** Work mode from the published location / work model text. */
export function workModeOf(location: string | null | undefined, workModel?: string | null): WorkMode {
  const text = `${location ?? ""} ${workModel ?? ""}`;
  if (/hybrid|hybride/i.test(text)) return "hybrid";
  if (/remote|home based|homeoffice|home office|telearbeit/i.test(text)) return "remote";
  return placeOf(location) ? "onsite" : "unknown";
}

/** Highest workload percentage published ("80-100%" → 100, "60%" → 60); null when not stated. */
export function workloadMax(workload: string | null | undefined): number | null {
  const values = (workload ?? "").match(/\d{2,3}/g)?.map(Number).filter((n) => n > 0 && n <= 100) ?? [];
  return values.length ? Math.max(...values) : null;
}
