"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { supportedLocales, type Locale } from "./core";
export async function changeLocale(locale:Locale){
 if(!supportedLocales.includes(locale))throw new Error("Unsupported language");
 (await cookies()).set("jobpilot-locale",locale,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:31536000});
 revalidatePath("/","layout");
}
