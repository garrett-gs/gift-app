import { Check, Clock } from "lucide-react";
import { buyerNames } from "@/lib/purchase-status";
import type { Purchase, Person } from "@/lib/types";

// Strips across the bottom of an item's photo: who bought it, who's planning to.
// Family only: never shown on the owner's own list.
export function PurchaseBands({
  purchases,
  profiles,
  currentUserId,
  quantityDesired,
  showQuantity,
}: {
  purchases: Purchase[];
  profiles: Person[];
  currentUserId?: string;
  quantityDesired: number;
  showQuantity: boolean;
}) {
  const bought = purchases.filter((p) => p.is_purchased);
  const planning = purchases.filter((p) => !p.is_purchased);
  if (!bought.length && !planning.length) return null;

  const boughtTotal = bought.reduce((sum, p) => sum + p.quantity, 0);
  const planners = buyerNames(planning, profiles, currentUserId);
  const plannerVerb =
    planning.length === 1 && planning[0].purchaser_id !== currentUserId ? "is" : "are";

  return (
    <div>
      {bought.length > 0 && (
        <p className="flex items-center gap-2 bg-green-700 px-4 py-2 text-sm font-bold text-white">
          <Check className="h-4 w-4 shrink-0" strokeWidth={3} />
          <span className="min-w-0">
            {buyerNames(bought, profiles, currentUserId)} bought{" "}
            {showQuantity ? `${boughtTotal} of ${quantityDesired}` : "this"}
          </span>
        </p>
      )}
      {planning.length > 0 && (
        <p className="flex items-center gap-2 bg-amber-300 px-4 py-2 text-sm font-bold text-amber-950">
          <Clock className="h-4 w-4 shrink-0" strokeWidth={2.5} />
          <span className="min-w-0">
            {planners === "You" ? "You're" : `${planners} ${plannerVerb}`} planning to buy this
          </span>
        </p>
      )}
    </div>
  );
}
