"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";

const NOT_SAVED = "Didn't save";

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
