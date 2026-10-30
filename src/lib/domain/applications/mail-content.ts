import { plainText } from "@/lib/domain/ingestion/feed";
/** Preserve paragraphs as text; never render email HTML or remote images. */
export function mailText(html:string) {
 return html.replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6]|tr)>/gi,"\n").split("\n").map(line=>plainText(line)).filter(Boolean).join("\n").slice(0,12000);
}
