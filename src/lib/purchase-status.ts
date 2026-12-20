import type { Purchase, Person, RegistryItem } from "@/lib/types";

// "Planning to buy" isn't bought yet, so it doesn't close the item
export function boughtCount(item: Pick<RegistryItem, "id">, purchases: Purchase[]) {
  return purchases
    .filter((p) => p.item_id === item.id && p.is_purchased)
    .reduce((sum, p) => sum + p.quantity, 0);
}

export function isFullyBought(
  item: Pick<RegistryItem, "id" | "quantity_desired">,
  purchases: Purchase[]
) {
  return boughtCount(item, purchases) >= item.quantity_desired;
}

// Gift cards can always take one more, so they never count as done
export const countsTowardProgress = (item: Pick<RegistryItem, "kind">) =>
  item.kind !== "gift_card";

// "You", "Blake", "Blake and Mom", "Blake, Mom and 2 others"
export function buyerNames(list: Purchase[], profiles: Person[], currentUserId?: string) {
  const byId = new Map(profiles.map((p) => [p.id, p.display_name]));
  const names = list
    .slice()
    .sort((a, b) => Number(b.purchaser_id === currentUserId) - Number(a.purchaser_id === currentUserId))
    .map((p) => (p.purchaser_id === currentUserId ? "You" : byId.get(p.purchaser_id) || "Someone"));
  if (names.length <= 2) return names.join(" and ");
  const others = names.length - 2;
  return `${names[0]}, ${names[1]} and ${others} other${others === 1 ? "" : "s"}`;
}

// When it was bought or planned: changes when "planning" becomes "bought"
export function purchaseTime(p: Purchase) {
  return p.purchased_at || p.created_at || "";
}
