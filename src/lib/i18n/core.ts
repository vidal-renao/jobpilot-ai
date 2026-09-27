import messages from "./messages.json";
export type Locale="es"|"en"|"de";
export const supportedLocales:Locale[]=["en","de","es"];
export function translator(locale:Locale) {
 return (text:string)=>((messages as Record<string,Partial<Record<Locale,string>>>)[text]?.[locale] ?? text);
}
