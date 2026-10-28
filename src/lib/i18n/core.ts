import { entryMessages } from "./entry-messages";
import messages from "./messages.json";
export type Locale="es"|"en"|"de";
export const DEFAULT_LOCALE:Locale="en";
export const supportedLocales:Locale[]=["en","de","es"];
export function translator(locale:Locale) {
 return (text:string)=>(entryMessages[text]?.[locale] ?? (messages as Record<string,Partial<Record<Locale,string>>>)[text]?.[locale] ?? text);
}
