import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

// False until migration 00015 has been run, so the choices stay hidden.
export async function requestsEnabled(supabase: Client): Promise<boolean> {
  const { error } = await supabase.from("registry_items").select("kind").limit(1);
  return !error;
}
