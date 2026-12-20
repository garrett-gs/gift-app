"use client";

import { useState, useTransition } from "react";
import { Check, Clock, Loader2, ShoppingCart } from "lucide-react";
import { markItem, setPurchaseAnonymous, unmarkPurchased } from "@/actions/purchases";
import type { ActionResult, Purchase } from "@/lib/types";

interface PurchaseButtonProps {
  itemId: string;
  registrySlug: string;
  currentUserId: string;
  purchases: Purchase[];
  // Others have already bought everything that was asked for
  fullyPurchased: boolean;
  // The card already says who bought it
  hideStatus?: boolean;
}

const BUTTON =
  "inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-sm font-medium hover:bg-muted disabled:opacity-50";
const LINK = "py-2 text-xs text-muted-foreground underline hover:text-foreground disabled:opacity-50";

export function PurchaseButton({
  itemId,
  registrySlug,
  currentUserId,
  purchases,
  fullyPurchased,
  hideStatus = false,
}: PurchaseButtonProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const mine = purchases.find((p) => p.purchaser_id === currentUserId);

  function run(action: () => Promise<ActionResult>) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.success) startTransition(() => setError(result.error));
      } catch {
        startTransition(() => setError("That didn't save. Check your signal and try again."));
      }
    });
  }

  if (fullyPurchased && !mine) return null;

  const boughtButton = (
    <button
      type="button"
      className={BUTTON}
      onClick={() => run(() => markItem(itemId, registrySlug, true))}
      disabled={pending}
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
      I bought this
    </button>
  );

  return (
    <div className="space-y-1">
      {mine ? (
        <>
          {!hideStatus && (
            <p className="flex items-center gap-1.5 text-sm font-medium text-green-700">
              {mine.is_purchased ? <Check className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
              {mine.is_purchased ? "You bought this" : "You're planning to buy this"}
            </p>
          )}
          {!mine.is_purchased && <div className="flex pt-1">{boughtButton}</div>}
          <div className="flex flex-wrap gap-x-4">
            <button
              type="button"
              className={LINK}
              onClick={() => run(() => unmarkPurchased(mine.id, registrySlug))}
              disabled={pending}
            >
              Undo
            </button>
            <button
              type="button"
              className={LINK}
              onClick={() =>
                run(() => setPurchaseAnonymous(mine.id, registrySlug, !mine.is_anonymous))
              }
              disabled={pending}
            >
              {mine.is_anonymous ? "Show my name on the thank-you list" : "Hide my name on the thank-you list"}
            </button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          {boughtButton}
          <button
            type="button"
            className={BUTTON}
            onClick={() => run(() => markItem(itemId, registrySlug, false))}
            disabled={pending}
          >
            <Clock className="h-4 w-4" />
            Planning to buy
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
