import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

// People the user has hearted, in the order they were hearted. Null means
// not available yet (migration 00014 not run), so hide the hearts.
export async function getFavoritePeopleIds(
  supabase: Client,
  userId: string
): Promise<string[] | null> {
  const { data, error } = await supabase
    .from("favorite_people")
    .select("person_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  return error ? null : data.map((f) => f.person_id);
}
