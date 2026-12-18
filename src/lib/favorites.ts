import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

// Registry ids the user has hearted, newest first. Null means favorites
// aren't available (migration 00011 not run yet), so hide the hearts.
export async function getFavoriteIds(
  supabase: Client,
  userId: string
): Promise<string[] | null> {
  const { data, error } = await supabase
    .from("registry_favorites")
    .select("registry_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return error ? null : data.map((f) => f.registry_id);
}
