"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types";

const SIGNED_OUT = "You've been signed out. Please log in again.";
const NOT_SAVED = "That didn't save. Please try again.";

async function currentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

// Marks the item as bought or planned. Works whether or not this person has
// marked it before, so "planning" can become "bought".
export async function markItem(
  itemId: string,
  registrySlug: string,
  purchased: boolean
): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { success: false, error: SIGNED_OUT };

  const { data: updated, error: updateError } = await supabase
    .from("purchases")
    // Moves it back to the top of everyone's "just bought" list
    .update({ is_purchased: purchased, purchased_at: new Date().toISOString() })
    .eq("item_id", itemId)
    .eq("purchaser_id", user.id)
    .select("id");

  if (updateError || !updated?.length) {
    const { error } = await supabase.from("purchases").insert({
      item_id: itemId,
      purchaser_id: user.id,
      quantity: 1,
      is_purchased: purchased,
    });
    if (error) {
      console.error("[purchases] mark failed", updateError?.code, error.code, error.message);
      return {
        success: false,
        // Row-level security: only followers can mark gifts
        error: error.code === "42501" ? "Follow this registry first, then try again." : NOT_SAVED,
      };
    }
  }

  revalidatePath(`/registries/${registrySlug}`);
  return { success: true, data: undefined };
}

export async function setPurchaseAnonymous(
  purchaseId: string,
  registrySlug: string,
  anonymous: boolean
): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { success: false, error: SIGNED_OUT };

  const { data, error } = await supabase
    .from("purchases")
    .update({ is_anonymous: anonymous })
    .eq("id", purchaseId)
    .eq("purchaser_id", user.id)
    .select("id");
  if (error || !data?.length) {
    console.error("[purchases] anonymous failed", error?.code, error?.message);
    return { success: false, error: NOT_SAVED };
  }

  revalidatePath(`/registries/${registrySlug}`);
  return { success: true, data: undefined };
}

export async function unmarkPurchased(
  purchaseId: string,
  registrySlug: string
): Promise<ActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { success: false, error: SIGNED_OUT };

  const { error } = await supabase
    .from("purchases")
    .delete()
    .eq("id", purchaseId)
    .eq("purchaser_id", user.id);
  if (error) {
    console.error("[purchases] undo failed", error.code, error.message);
    return { success: false, error: NOT_SAVED };
  }

  revalidatePath(`/registries/${registrySlug}`);
  return { success: true, data: undefined };
}
