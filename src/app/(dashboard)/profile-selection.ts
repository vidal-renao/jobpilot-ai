"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveProfile, ACTIVE_PROFILE_COOKIE } from "@/lib/domain/professional-profile/active";

export async function selectActiveProfile(id: string) {
  if (!z.uuid().safeParse(id).success) return { error: "Perfil no válido." };
  const { profiles } = await getActiveProfile();
  if (!profiles.some((profile) => profile.id === id)) return { error: "Perfil no disponible." };
  (await cookies()).set(ACTIVE_PROFILE_COOKIE, id, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30,
  });
  revalidatePath("/", "layout");
  return { error: null };
}
