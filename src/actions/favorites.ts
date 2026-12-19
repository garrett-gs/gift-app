"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { subscribe } from "@/actions/subscriptions";
import { getFavoritePeopleIds, MAX_FAVORITE_PEOPLE } from "@/lib/favorites";
import type { ActionResult } from "@/lib/types";

const NOT_SAVED = "Didn't save";

export async function setFavorite(
  registryId: string,
  favorite: boolean
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  if (favorite) {
    // Hearting a registry also follows it
    const { data: existing } = await supabase
      .from("subscriptions")
      .select("id")
      .eq("registry_id", registryId)
      .eq("subscriber_id", user.id)
      .maybeSingle();
    if (!existing) {
      const followed = await subscribe(registryId);
      if (!followed.success) return { success: false, error: NOT_SAVED };
    }
  }

  const { error } = favorite
    ? await supabase
        .from("registry_favorites")
        .upsert(
          { user_id: user.id, registry_id: registryId },
          { onConflict: "user_id,registry_id", ignoreDuplicates: true }
        )
    : await supabase
        .from("registry_favorites")
        .delete()
        .eq("user_id", user.id)
        .eq("registry_id", registryId);

  if (error) {
    return { success: false, error: NOT_SAVED };
  }

  revalidatePath("/dashboard");
  return { success: true, data: undefined };
}

export async function setFavoritePerson(
  personId: string,
  favorite: boolean
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  if (favorite) {
    const current = await getFavoritePeopleIds(supabase, user.id);
    if (!current) return { success: false, error: NOT_SAVED };
    if (!current.includes(personId) && current.length >= MAX_FAVORITE_PEOPLE) {
      return {
        success: false,
        error: `You already have ${MAX_FAVORITE_PEOPLE} favorites. Remove one first.`,
      };
    }
  }

  const { error } = favorite
    ? await supabase
        .from("favorite_people")
        .upsert(
          { user_id: user.id, person_id: personId },
          { onConflict: "user_id,person_id", ignoreDuplicates: true }
        )
    : await supabase
        .from("favorite_people")
        .delete()
        .eq("user_id", user.id)
        .eq("person_id", personId);

  if (error) {
    return { success: false, error: NOT_SAVED };
  }

  revalidatePath("/dashboard");
  return { success: true, data: undefined };
}
