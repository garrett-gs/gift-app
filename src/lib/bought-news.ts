import type { createClient } from "@/lib/supabase/server";
import type { Person, Purchase } from "@/lib/types";
import { getPeople } from "@/lib/people";
import { getSeen } from "@/lib/seen";
import { purchaseTime } from "@/lib/purchase-status";

type Client = Awaited<ReturnType<typeof createClient>>;

export type BoughtEvent = {
  id: string;
  itemName: string;
  imageUrl: string | null;
  registry: { id: string; title: string; slug: string };
  buyer: Person | null;
  mine: boolean;
  bought: boolean; // false = planning to buy
  at: string;
  isNew: boolean;
};

export type BoughtNews = {
  events: BoughtEvent[]; // newest first
  newCount: number; // others' purchases not looked at yet
};

// Long id lists don't fit in one request
const CHUNK = 150;
function chunks<T>(list: T[]) {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += CHUNK) out.push(list.slice(i, i + CHUNK));
  return out;
}

// Gifts bought (or planned) for the people the user follows, by person id.
// Never includes the user's own registries: nobody learns what they're getting.
// The database enforces that too (purchases policy, migration 00004).
export async function getBoughtNews(
  supabase: Client,
  userId: string,
  personId?: string
): Promise<Map<string, BoughtNews>> {
  const news = new Map<string, BoughtNews>();

  const { data: subs } = await supabase
    .from("subscriptions")
    .select("registry_id")
    .eq("subscriber_id", userId);
  if (!subs?.length) return news;

  let registryQuery = supabase
    .from("registries")
    .select("id, title, slug, owner_id")
    .in("id", subs.map((s) => s.registry_id))
    .neq("owner_id", userId);
  if (personId) registryQuery = registryQuery.eq("owner_id", personId);
  const { data: registries } = await registryQuery;
  const theirs = (registries || []).filter((r) => r.owner_id !== userId);
  if (!theirs.length) return news;

  const { data: items } = await supabase
    .from("registry_items")
    .select("id, name, image_url, registry_id")
    .in("registry_id", theirs.map((r) => r.id))
    .eq("is_archived", false)
    .limit(3000);
  if (!items?.length) return news;

  const results = await Promise.all(
    chunks(items.map((i) => i.id)).map((ids) =>
      supabase.from("purchases").select("*").in("item_id", ids)
    )
  );
  const purchases: Purchase[] = results.flatMap((r) => r.data || []);
  if (!purchases.length) return news;

  const [buyers, seenUpTo] = await Promise.all([
    getPeople(supabase, [...new Set(purchases.map((p) => p.purchaser_id))]),
    getSeen(userId, "bought"),
  ]);
  const buyerById = new Map(buyers.map((b) => [b.id, b]));
  const itemById = new Map(items.map((i) => [i.id, i]));
  const registryById = new Map(theirs.map((r) => [r.id, r]));

  purchases
    .slice()
    .sort((a, b) => purchaseTime(b).localeCompare(purchaseTime(a)))
    .forEach((p) => {
      const item = itemById.get(p.item_id);
      const registry = item && registryById.get(item.registry_id);
      if (!item || !registry) return;
      const mine = p.purchaser_id === userId;
      const at = purchaseTime(p);
      const isNew = !mine && Date.parse(at) > seenUpTo(registry.owner_id);
      const entry = news.get(registry.owner_id) || { events: [], newCount: 0 };
      entry.events.push({
        id: p.id,
        itemName: item.name,
        imageUrl: item.image_url,
        registry: { id: registry.id, title: registry.title, slug: registry.slug },
        buyer: buyerById.get(p.purchaser_id) || null,
        mine,
        bought: p.is_purchased,
        at,
        isNew,
      });
      if (isNew) entry.newCount++;
      news.set(registry.owner_id, entry);
    });

  return news;
}
