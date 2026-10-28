import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { translator, supportedLocales, DEFAULT_LOCALE, type Locale } from "./core";
export const getLocale=cache(async():Promise<Locale>=>{const value=(await cookies()).get("jobpilot-locale")?.value;return supportedLocales.includes(value as Locale)?value as Locale:DEFAULT_LOCALE;});
export async function getTranslator(){return translator(await getLocale());}
