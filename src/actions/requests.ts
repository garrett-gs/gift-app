"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { requestSchema, type RequestInput } from "@/lib/validators/request";
import type { ActionResult } from "@/lib/types";

// Several people can each give a gift card; an idea is one gift.
const GIFT_CARD_QUANTITY = 99;

function toRow(input: RequestInput) {
  const isGiftCard = input.kind === "gift_card";
  const images = isGiftCard ? [] : input.imageUrls;
  return {
    kind: input.kind,
    name:
      isGiftCard && !/gift\s*card/i.test(input.name)
        ? `${input.name} gift card`
        : input.name,
    description: input.description || null,
    price: input.price,
    ...(input.priority && { priority: input.priority }),
    url: input.url || null,
    // First picture doubles as the normal item photo (What's New, Thank Yous)
    image_url: images[0] || null,
    image_urls: images,
    quantity_desired: isGiftCard ? GIFT_CARD_QUANTITY : 1,
  };
}

export async function addRequest(
  registryId: string,
  input: RequestInput
): Promise<ActionResult> {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Not authenticated" };

  const { data: registry } = await supabase
    .from("registries")
    .select("slug")
    .eq("id", registryId)
    .eq("owner_id", user.id)
    .single();
  if (!registry) return { success: false, error: "Registry not found" };

  const { error } = await supabase
    .from("registry_items")
    .insert({ registry_id: registryId, ...toRow(parsed.data) });
  if (error) return { success: false, error: "Couldn't save. Please try again." };

  revalidatePath(`/registries/${registry.slug}`);
  return { success: true, data: undefined };
}

export async function updateRequest(
  itemId: string,
  registrySlug: string,
  input: RequestInput
): Promise<ActionResult> {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("registry_items")
    .update(toRow(parsed.data))
    .eq("id", itemId)
    .select("id");
  if (error || !data?.length) {
    return { success: false, error: "Couldn't save. Please try again." };
  }

  revalidatePath(`/registries/${registrySlug}`);
  return { success: true, data: undefined };
}
