import type { createClient } from "@/lib/supabase/server";
import type { Person } from "@/lib/types";
import { getPeople } from "@/lib/people";
import { storeFromUrl } from "@/lib/store-name";
import { getSeen } from "@/lib/seen";

type Client = Awaited<ReturnType<typeof createClient>>;

const DAYS = 30;

export type NewItem = {
  id: string;
  name: string;
  price: number | null;
  image_url: string | null;
  description: string | null;
  store: string | null;
  created_at: string;
  registry: { id: string; title: string; slug: string };
  isNew: boolean;
};

export type PersonUpdates = {
  person: Person;
  items: NewItem[]; // last 30 days, newest first
  newCount: number; // of those, not looked at yet
};

// Everyone the user follows (or just personId), with what they've added lately.
export async function getWhatsNew(
  supabase: Client,
  userId: string,
  personId?: string
): Promise<PersonUpdates[]> {
  const { data: subs } = await supabase
    .from("subscriptions")
    .select("registry_id")
    .eq("subscriber_id", userId);
  if (!subs?.length) return [];

  let registryQuery = supabase
    .from("registries")
    .select("id, title, slug, owner_id")
    .in("id", subs.map((s) => s.registry_id));
  if (personId) registryQuery = registryQuery.eq("owner_id", personId);
  const { data: registries } = await registryQuery;
  if (!registries?.length) return [];

  const since = new Date();
  since.setDate(since.getDate() - DAYS);

  const [people, { data: items }, seenUpTo] = await Promise.all([
    getPeople(supabase, [...new Set(registries.map((r) => r.owner_id))]),
    supabase
      .from("registry_items")
      // Not every setup has the "kind" column yet, and naming it would fail there
      .select("*")
      .in("registry_id", registries.map((r) => r.id))
      .eq("is_archived", false)
      .gte("created_at", since.toISOString())
      .order("created_at", { ascending: false })
      .limit(1000),
    getSeen(userId),
  ]);

  const registryById = new Map(registries.map((r) => [r.id, r]));

  return people.map((person) => {
    const theirs = (items || []).flatMap((item) => {
      const registry = registryById.get(item.registry_id);
      if (registry?.owner_id !== person.id) return [];
      return [
        {
          id: item.id,
          name: item.name,
          price: item.price,
          image_url: item.image_url,
          description: item.description,
          // An idea's link is only an example, not where to buy it
          store: item.store_name || (item.kind === "idea" ? null : storeFromUrl(item.url)),
          created_at: item.created_at,
          registry: { id: registry.id, title: registry.title, slug: registry.slug },
          isNew: Date.parse(item.created_at) > seenUpTo(person.id),
        },
      ];
    });
    return {
      person,
      items: theirs,
      newCount: theirs.filter((i) => i.isNew).length,
    };
  });
}
