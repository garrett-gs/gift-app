import type { createClient } from "@/lib/supabase/server";
import type { Person } from "@/lib/types";

type Client = Awaited<ReturnType<typeof createClient>>;

// Other people's profiles can't be read from the table directly; get_people
// returns only what the signed-in user may see (see migration 00010).
// The table query is a fallback for before that migration has been run.
export async function getPeople(supabase: Client, ids: string[]): Promise<Person[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.rpc("get_people", { p_ids: ids });
  if (!error) return data || [];

  const { data: rows } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, bio, interests, dislikes, birthday")
    .in("id", ids);
  return rows || [];
}

export type FoundPerson = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  matched_email: string | null;
  matched_phone: string | null;
};

export async function findPeople(
  supabase: Client,
  userId: string,
  emails: string[],
  phones: string[]
): Promise<FoundPerson[]> {
  const { data, error } = await supabase.rpc("find_people", {
    p_emails: emails,
    p_phones: phones,
  });
  if (!error) return data || [];

  const found = new Map<string, FoundPerson>();
  for (const [column, values] of [["email", emails], ["phone", phones]] as const) {
    if (values.length === 0) continue;
    const { data: rows } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, email, phone")
      .in(column, values)
      .neq("id", userId);
    for (const r of rows || []) {
      found.set(r.id, {
        id: r.id,
        display_name: r.display_name,
        avatar_url: r.avatar_url,
        matched_email: emails.includes(r.email) ? r.email : null,
        matched_phone: r.phone && phones.includes(r.phone) ? r.phone : null,
      });
    }
  }
  return [...found.values()];
}
