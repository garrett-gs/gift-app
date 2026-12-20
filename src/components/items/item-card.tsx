"use client";

import { useState } from "react";
import { Check, CreditCard, ExternalLink, Lightbulb, MapPin, GiftIcon, Loader2, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { WantMeter } from "@/components/items/want-meter";
import { useWantLevel } from "@/components/items/use-want-level";
import { PurchaseButton } from "@/components/items/purchase-button";
import { IdeaPhotos } from "@/components/items/idea-photos";
import { PurchaseBands } from "@/components/items/purchase-band";
import { SubscribeButton } from "@/components/invitations/subscribe-button";
import { markReceived } from "@/actions/items";
import { boughtCount, buyerNames, purchaseTime } from "@/lib/purchase-status";
import { timeAgo } from "@/lib/time-ago";
import type { RegistryItem, Purchase, Person } from "@/lib/types";

const STORE_NAMES: Record<string, string> = {
  amazon: "Amazon",
  target: "Target",
  walmart: "Walmart",
  bestbuy: "Best Buy",
  rei: "REI",
  scheels: "Scheels",
  costco: "Costco",
  homedepot: "Home Depot",
  lowes: "Lowe's",
  kohls: "Kohl's",
  nordstrom: "Nordstrom",
  etsy: "Etsy",
  wayfair: "Wayfair",
  dickssportinggoods: "Dick's",
  macys: "Macy's",
};

// "https://www.scheels.com/p/..." -> "Scheels"
function storeName(url: string): string | null {
  try {
    const host = new URL(url).hostname.replace(/^(www|m|smile)\./, "");
    const base = host.split(".")[0];
    if (STORE_NAMES[base]) return STORE_NAMES[base];
    return base ? base.charAt(0).toUpperCase() + base.slice(1) : null;
  } catch {
    return null;
  }
}

interface ItemCardProps {
  item: RegistryItem;
  registrySlug: string;
  isOwner: boolean;
  isSubscriber: boolean;
  currentUserId?: string;
  purchases?: Purchase[];
  purchaserProfiles?: Person[];
  onTap?: (item: RegistryItem) => void;
}

export function ItemCard({
  item,
  registrySlug,
  isOwner,
  isSubscriber,
  currentUserId,
  purchases = [],
  purchaserProfiles = [],
  onTap,
}: ItemCardProps) {
  const [receiving, setReceiving] = useState(false);
  const [received, setReceived] = useState(false);
  const want = useWantLevel(item.id, registrySlug, item.priority);
  const isIdea = item.kind === "idea";
  const isGiftCard = item.kind === "gift_card";
  const ideaImages = isIdea ? item.image_urls || [] : [];
  const itemPurchases = purchases.filter((p) => p.item_id === item.id);
  const totalPurchased = boughtCount(item, purchases);
  const fullyPurchased = totalPurchased >= item.quantity_desired;
  const seesPurchases = !isOwner && isSubscriber;

  async function handleMarkReceived(e: React.MouseEvent) {
    e.stopPropagation();
    setReceiving(true);
    const result = await markReceived(item.id, registrySlug);
    if (result.success) {
      setReceived(true);
    }
    setReceiving(false);
  }

  if (received) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-dashed p-8 text-center">
        <div>
          <GiftIcon className="mx-auto h-8 w-8 text-green-600" />
          <p className="mt-2 text-sm font-medium text-green-600">Received!</p>
        </div>
      </div>
    );
  }

  // Bought: a small card in "Already taken care of"
  if (seesPurchases && fullyPurchased) {
    const bought = itemPurchases.filter((p) => p.is_purchased);
    const latest = bought.map(purchaseTime).sort().pop();
    const thumb = item.image_url || ideaImages[0];
    return (
      <div className="flex overflow-hidden rounded-lg border bg-card">
        <div className="relative w-24 shrink-0 bg-muted">
          {thumb ? (
            <img src={thumb} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <GiftIcon className="absolute left-1/2 top-[38%] h-7 w-7 -translate-x-1/2 -translate-y-1/2 text-muted-foreground" />
          )}
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-green-700 py-1 text-xs font-extrabold tracking-wide text-white">
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
            BOUGHT
          </span>
        </div>
        <div className="min-w-0 flex-1 space-y-0.5 p-3">
          <h3 className="font-semibold leading-tight">{item.name}</h3>
          <p className="text-sm font-semibold text-green-700 dark:text-green-500">
            {buyerNames(bought, purchaserProfiles, currentUserId)} bought{" "}
            {item.quantity_desired > 1 ? `all ${item.quantity_desired}` : "this"}
          </p>
          {latest && (
            <p className="text-xs text-muted-foreground" suppressHydrationWarning>
              {timeAgo(latest)}
            </p>
          )}
          {currentUserId && itemPurchases.some((p) => p.purchaser_id === currentUserId) && (
            <PurchaseButton
              itemId={item.id}
              registrySlug={registrySlug}
              currentUserId={currentUserId}
              purchases={itemPurchases}
              fullyPurchased
              hideStatus
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden rounded-lg border transition-colors ${
        onTap ? "cursor-pointer active:bg-muted/50" : ""
      }`}
      onClick={() => onTap?.({ ...item, priority: want.level })}
      role={onTap ? "button" : undefined}
      tabIndex={onTap ? 0 : undefined}
    >
      {ideaImages.length > 0 && <IdeaPhotos images={ideaImages} name={item.name} />}
      {item.image_url && ideaImages.length === 0 && (
        item.url && !isOwner ? (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            aria-label={`View ${item.name} online`}
          >
            <img
              src={item.image_url}
              alt={item.name}
              className="h-40 w-full object-cover"
            />
          </a>
        ) : (
          <img
            src={item.image_url}
            alt={item.name}
            className="h-40 w-full object-cover"
          />
        )
      )}
      {seesPurchases && (
        <PurchaseBands
          purchases={itemPurchases}
          profiles={purchaserProfiles}
          currentUserId={currentUserId}
          quantityDesired={item.quantity_desired}
          showQuantity={item.quantity_desired > 1 && !isGiftCard}
        />
      )}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-tight">{item.name}</h3>
          {(isIdea || isGiftCard) && (
            <Badge variant="secondary" className="gap-1">
              {isIdea ? <Lightbulb className="h-3 w-3" /> : <CreditCard className="h-3 w-3" />}
              {isIdea ? "Idea" : "Gift card"}
            </Badge>
          )}
        </div>

        {item.description && (
          <p className={`mt-2 text-sm text-muted-foreground ${isIdea || isGiftCard ? "whitespace-pre-line" : "line-clamp-2"}`}>
            {item.description}
          </p>
        )}

        <div className="mt-3 flex items-center gap-3">
          {item.price != null && (
            item.regular_price != null && Number(item.regular_price) > Number(item.price) ? (
              <span className="flex items-baseline gap-1.5 text-sm">
                <span className="font-medium text-red-600 dark:text-red-400">
                  ${Number(item.price).toFixed(2)}
                </span>
                <s className="text-xs text-muted-foreground">
                  ${Number(item.regular_price).toFixed(2)}
                </s>
                <span className="text-xs font-medium text-red-600 dark:text-red-400">
                  Sale
                </span>
              </span>
            ) : (
              <span className="text-sm font-medium">
                {isIdea && "Around "}${Number(item.price).toFixed(2)}
              </span>
            )
          )}
          {isGiftCard && item.price == null && (
            <span className="text-sm font-medium">Any amount</span>
          )}
          {item.quantity_desired > 1 && !isGiftCard && (
            <span className="text-xs text-muted-foreground">
              Qty: {isOwner ? item.quantity_desired : `${totalPurchased}/${item.quantity_desired}`}
            </span>
          )}
        </div>

        <div className="mt-3" onClick={isOwner ? (e) => e.stopPropagation() : undefined}>
          <WantMeter level={want.level} onChange={isOwner ? want.change : undefined} />
          {want.error && <p className="mt-1 text-xs text-destructive">{want.error}</p>}
        </div>

        {item.store_name && (
          <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3 shrink-0" />
            {item.store_name}{item.store_address ? ` — ${item.store_address}` : ""}
          </p>
        )}

        {item.notes && (
          <p className="mt-2 text-xs text-muted-foreground italic">
            {item.notes}
          </p>
        )}

        {/* Quick link to the store's product page */}
        {item.url && (
          <div className="mt-3" onClick={(e) => e.stopPropagation()}>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex w-full items-center justify-center gap-1.5 rounded-md py-2.5 text-sm font-medium transition-colors ${
                !isOwner
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "border text-primary hover:bg-muted"
              }`}
            >
              {!isOwner ? <ShoppingBag className="h-4 w-4" /> : <ExternalLink className="h-4 w-4" />}
              {(() => {
                if (isIdea) return "See an example";
                const store = storeName(item.url);
                if (!isOwner) return store ? `Buy at ${store}` : "Buy online";
                return store ? `View at ${store}` : "View product";
              })()}
            </a>
          </div>
        )}

        {/* Purchase info — only visible to subscribers, NEVER to owner */}
        {seesPurchases && currentUserId && (
          <div className="mt-3" onClick={(e) => e.stopPropagation()}>
            <PurchaseButton
              itemId={item.id}
              registrySlug={registrySlug}
              currentUserId={currentUserId}
              purchases={itemPurchases}
              fullyPurchased={fullyPurchased}
              hideStatus
            />
          </div>
        )}

        {!isOwner && !isSubscriber && currentUserId && (
          <div className="mt-3" onClick={(e) => e.stopPropagation()}>
            <SubscribeButton registryId={item.registry_id} label="Follow to mark as bought" />
          </div>
        )}

        {/* Mark as received — only visible to owner */}
        {isOwner && (
          <div className="mt-3 pt-2 border-t" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={handleMarkReceived}
              disabled={receiving}
              className="w-full flex items-center justify-center gap-1.5 rounded-md bg-green-50 py-2 text-xs font-medium text-green-700 hover:bg-green-100 transition-colors disabled:opacity-50"
            >
              {receiving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <GiftIcon className="h-3.5 w-3.5" />
              )}
              {receiving ? "Removing..." : "Got it! Mark as received"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
