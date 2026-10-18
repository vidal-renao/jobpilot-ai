import { normalizeText } from "@/lib/catalogue/roles";
import { placeOf } from "@/lib/catalogue/places";

const CH_PLACES = ["zurich","basel","bern","geneve","geneva","genf","lausanne","luzern","lucerne","st gallen","winterthur","chur","zug","aarau","baden","olten","solothurn","schaffhausen","fribourg","freiburg","neuchatel","sion","lugano","bellinzona","thun","biel","bienne","bulach","allschwil","pratteln","liestal","muttenz","rotkreuz","visp","davos","landquart","wil","frauenfeld","kreuzlingen","rapperswil","uster","dubendorf","kloten","opfikon","wallisellen","schlieren","dietikon","reinach","rheinfelden","sargans","buchs","schweiz","switzerland","suisse","svizzera"];
const LI_PLACES = ["liechtenstein","vaduz","schaan","eschen","balzers","triesen","ruggell","mauren"];
const CANTONS = ["zh","be","lu","ur","sz","ow","nw","gl","zg","fr","so","bs","bl","sh","ar","ai","sg","gr","ag","tg","ti","vd","vs","ne","ge","ju"];
/** Remote work open to the whole region, workable from Switzerland. */
const BROAD_REMOTE = ["emea","europe","europa","worldwide","anywhere","dach","weltweit"];
const REMOTE = /\b(remote|remoto|home based|homeoffice|home office|teletrabajo|telearbeit)\b/;
/**
 * Places that are explicitly outside Switzerland/Liechtenstein. Unknown town names stay unknown
 * (never guessed as foreign): countries, regions, large cities and towns already seen in alerts.
 */
const FOREIGN = [
  "spain","espana","germany","deutschland","austria","osterreich","france","frankreich","italy","italia","italien","portugal","netherlands","belgium","poland","czech republic","united kingdom","uk","england","ireland","sweden","norway","denmark","finland",
  "united states","usa","us","canada","americas","apac","asia","india","china","taiwan","japan","singapore","australia","brazil","mexico","texas","california","new york",
  "madrid","barcelona","zaragoza","valencia","sevilla","malaga","bilbao","basque country","pais vasco","vitoria gasteiz","albacete","figueres","munich","munchen","berlin","hamburg","frankfurt","stuttgart","koln","cologne","dusseldorf","wien","vienna","graz","paris","lyon","milano","milan","london","dublin","toronto","bangalore","beijing","taipei","tokyo",
  // Towns seen in LinkedIn alerts without a country (Germany, Austria, Spain).
  "chemnitz","ebingen","grafenau","wiesbaden","celle","waidhofen","worgl","lahr","brunswick","braunschweig","langenfeld","hennef","birkenfeld","mittenaar","griesheim","schoppingen","lingen","kassel","rutesheim",
  "navalmoral de la mata","los barrios","san fernando de henares","sant boi de llobregat","torrejon de ardoz","alcobendas","getafe","leganes","las rozas",
];

export type LocationRegion = "li" | "ch" | "remote" | "outside";
export interface LocationFit { score: number; label: string; region: LocationRegion }

const has = (text: string, terms: string[]) => terms.some((term) => text.includes(` ${term} `));

/**
 * Deterministic CH/FL detection from the location text the source published. Unknown stays unknown (null).
 * "outside" means the text names a place outside CH/FL with no region-wide remote option: the offer is
 * not workable from Basel and is not shown as compatible.
 */
export function locationFit(location: string | null | undefined): LocationFit | null {
  if (!location || /not specified|nicht angegeben|no indicada|ubicación no indicada/i.test(location)) return null;
  const text = ` ${normalizeText(location)} `;
  if (has(text, LI_PLACES)) return { score: 100, label: "Liechtenstein", region: "li" };
  if (has(text, CH_PLACES) || CANTONS.some((c) => new RegExp(`(^| )${c}( |$)`).test(text.trim()) && /,|\b\d{4}\b/.test(location)) || /\b[1-9]\d{3}\s+\p{Lu}/u.test(location)) {
    return { score: 100, label: "Suiza", region: "ch" };
  }
  if (has(text, BROAD_REMOTE)) return { score: 50, label: "Remoto / Europa", region: "remote" };
  if (has(text, FOREIGN)) return { score: 0, label: "Fuera de Suiza y Liechtenstein", region: "outside" };
  if (REMOTE.test(text)) return { score: 50, label: "Remoto", region: "remote" };
  if (placeOf(location)) return { score: 100, label: "Suiza", region: "ch" };
  return null;
}
