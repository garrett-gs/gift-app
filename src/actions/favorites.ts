"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { subscribe } from "@/actions/subscriptions";
import type { ActionResult } from "@/lib/types";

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
      if (!followed.success) return followed;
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
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard");
  return { success: true, data: undefined };
}
