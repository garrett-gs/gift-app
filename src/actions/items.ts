"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { itemSchema } from "@/lib/validators/item";
import type { ActionResult } from "@/lib/types";

// Free geocoding using OpenStreetMap Nominatim
async function geocodeAddress(
  address: string
): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`,
      {
        headers: { "User-Agent": "GIFTApp/1.0" },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (res.ok) {
      const data = await res.json();
      if (data.length > 0) {
        return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
      }
    }
  } catch {
    // Geocoding failed silently — store will be saved without coordinates
  }
  return null;
}

// A store picked from the nearby list comes with its location; a typed one
// has to be looked up by address.
async function storeLocation(formData: FormData) {
  const lat = Number(formData.get("storeLat"));
  const lng = Number(formData.get("storeLng"));
  if (lat && lng && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    return { storeLat: lat, storeLng: lng };
  }
  const address = formData.get("storeAddress") as string | null;
  const coords = address ? await geocodeAddress(address) : null;
  return { storeLat: coords?.lat ?? null, storeLng: coords?.lng ?? null };
}

// Only keep a regular price when it's actually higher than the price paid.
function saleRegularPrice(price?: number, regular?: number): number | null {
  return price != null && regular != null && regular > price ? regular : null;
}

export async function addItem(
  registryId: string,
  formData: FormData
): Promise<ActionResult> {
  const raw = {
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    price: formData.get("price") || undefined,
    regularPrice: formData.get("regularPrice") || undefined,
    currency: formData.get("currency") || "USD",
    url: formData.get("url") || undefined,
    priority: formData.get("priority") || 3,
    notes: formData.get("notes") || undefined,
    quantityDesired: formData.get("quantityDesired") || 1,
  };

  const imageUrl = formData.get("imageUrl") as string || null;
  const category = formData.get("category") as string || "general";
  const size = formData.get("size") as string || null;
  const storeName = formData.get("storeName") as string || null;
  const storeAddress = formData.get("storeAddress") as string || null;

  // Append size info to notes if provided
  let notes = raw.notes as string || "";
  if (size) {
    notes = notes ? `Size: ${size} | ${notes}` : `Size: ${size}`;
  }
  if (category && category !== "general") {
    notes = notes ? `${notes} | Category: ${category}` : `Category: ${category}`;
  }

  const parsed = itemSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();

  // Verify ownership
  const { data: registry } = await supabase
    .from("registries")
    .select("id, slug")
    .eq("id", registryId)
    .single();

  if (!registry) {
    return { success: false, error: "Registry not found" };
  }

  const { storeLat, storeLng } = await storeLocation(formData);

  const { data, error } = await supabase.from("registry_items").insert({
    registry_id: registryId,
    name: parsed.data.name,
    description: parsed.data.description || null,
    price: parsed.data.price ?? null,
    regular_price: saleRegularPrice(parsed.data.price, parsed.data.regularPrice),
    currency: parsed.data.currency,
    url: parsed.data.url || null,
    image_url: imageUrl,
    priority: parsed.data.priority,
    notes: notes || null,
    quantity_desired: parsed.data.quantityDesired,
    store_name: storeName,
    store_address: storeAddress,
    store_lat: storeLat,
    store_lng: storeLng,
  }).select().single();

  if (error) {
    return { success: false, error: error.message };
  }

  if (!data) {
    return { success: false, error: "Failed to add item. Please try again." };
  }

  revalidatePath(`/registries/${registry.slug}`);
  return { success: true, data: undefined };
}

export async function updateItem(
  itemId: string,
  registrySlug: string,
  formData: FormData
): Promise<ActionResult> {
  const raw = {
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    price: formData.get("price") || undefined,
    regularPrice: formData.get("regularPrice") || undefined,
    currency: formData.get("currency") || "USD",
    url: formData.get("url") || undefined,
    priority: formData.get("priority") || 3,
    notes: formData.get("notes") || undefined,
    quantityDesired: formData.get("quantityDesired") || 1,
  };

  const imageUrl = formData.get("imageUrl") as string || null;
  const category = formData.get("category") as string || "general";
  const size = formData.get("size") as string || null;
  const storeName = formData.get("storeName") as string || null;
  const storeAddress = formData.get("storeAddress") as string || null;

  let notes = raw.notes as string || "";
  if (size) {
    notes = notes ? `Size: ${size} | ${notes}` : `Size: ${size}`;
  }
  if (category && category !== "general") {
    notes = notes ? `${notes} | Category: ${category}` : `Category: ${category}`;
  }

  const parsed = itemSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();

  const { storeLat, storeLng } = await storeLocation(formData);

  const { error } = await supabase
    .from("registry_items")
    .update({
      name: parsed.data.name,
      description: parsed.data.description || null,
      price: parsed.data.price ?? null,
    regular_price: saleRegularPrice(parsed.data.price, parsed.data.regularPrice),
      currency: parsed.data.currency,
      url: parsed.data.url || null,
      image_url: imageUrl,
      priority: parsed.data.priority,
      notes: notes || null,
      quantity_desired: parsed.data.quantityDesired,
      store_name: storeName,
      store_address: storeAddress,
      store_lat: storeLat,
      store_lng: storeLng,
    })
    .eq("id", itemId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath(`/registries/${registrySlug}`);
  return { success: true, data: undefined };
}

export async function markReceived(
  itemId: string,
  registrySlug: string
): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("registry_items")
    .update({ is_archived: true })
    .eq("id", itemId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath(`/registries/${registrySlug}`);
  return { success: true, data: undefined };
}

export async function deleteItem(
  itemId: string,
  registrySlug: string
): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("registry_items")
    .delete()
    .eq("id", itemId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath(`/registries/${registrySlug}`);
  return { success: true, data: undefined };
}
