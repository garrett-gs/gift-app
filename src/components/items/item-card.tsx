"use client";

import { useState } from "react";
import { Check, CreditCard, ExternalLink, Lightbulb, MapPin, GiftIcon, Loader2, ShoppingBag, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { WantMeter } from "@/components/items/want-meter";
import { useWantLevel } from "@/components/items/use-want-level";
import { PurchaseButton } from "@/components/items/purchase-button";
import { ItemPhotos } from "@/components/items/item-photos";
import { PhotoViewer } from "@/components/items/photo-viewer";
import { PurchaseBands } from "@/components/items/purchase-band";
import { SubscribeButton } from "@/components/invitations/subscribe-button";
import { markReceived } from "@/actions/items";
import { boughtCount, buyerNames, purchaseTime } from "@/lib/purchase-status";
import { isInfoPage, storeFromUrl } from "@/lib/store-name";
import { timeAgo } from "@/lib/time-ago";
import type { RegistryItem, Purchase, Person } from "@/lib/types";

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
  const [viewing, setViewing] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const want = useWantLevel(item.id, registrySlug, item.priority);
  const isIdea = item.kind === "idea";
  const isGiftCard = item.kind === "gift_card";
  const ideaImages = isIdea ? item.image_urls || [] : [];
  const photos = ideaImages.length > 0 ? ideaImages : item.image_url ? [item.image_url] : [];
  const infoLink = !!item.url && isInfoPage(item.url);
  // A scanned item's link doesn't tell the store, so its seller is saved as the store name
  const seller = item.url && !infoLink && !item.store_address ? item.store_name : null;
  const linkStore = isIdea ? null : storeFromUrl(item.url) || seller;
  const longDescription = !isIdea && !isGiftCard && (item.description?.length ?? 0) > 120;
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
    const thumb = photos[0];
    return (
      <div className="flex overflow-hidden rounded-lg border bg-card">
        <div className="relative w-24 shrink-0 bg-muted">
          {thumb ? (
            <button
              type="button"
              onClick={() => setViewing(thumb)}
              aria-label={`See the whole picture of ${item.name}`}
              className="absolute inset-0"
            >
              <img
                src={thumb}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </button>
          ) : (
            <GiftIcon className="absolute left-1/2 top-[38%] h-7 w-7 -translate-x-1/2 -translate-y-1/2 text-muted-foreground" />
          )}
          <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-green-700 py-1 text-xs font-extrabold tracking-wide text-white">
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
        <PhotoViewer src={viewing} name={item.name} onClose={() => setViewing(null)} />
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
      {(photos.length > 0 || !(isIdea || isGiftCard)) && <ItemPhotos images={photos} name={item.name} />}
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

        {/* Where it's sold, and the actual store when they picked one */}
        {linkStore && (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium">
            <Store className="h-4 w-4 shrink-0 text-muted-foreground" />
            Sold at {linkStore}
          </p>
        )}
        {item.store_name && (item.store_address || item.store_name !== linkStore) && (
          <p className="mt-1.5 flex items-start gap-1.5 text-sm font-medium">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0">
              {item.store_name}
              {item.store_address && (
                <span className="font-normal text-muted-foreground"> — {item.store_address}</span>
              )}
            </span>
          </p>
        )}
        {!linkStore && !item.store_name && !isIdea && !isGiftCard && (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Store className="h-4 w-4 shrink-0" />
            {isOwner ? "No store yet. Tap to add one" : "Store not listed"}
          </p>
        )}

        {item.description && (
          <p className={`mt-2 text-sm text-muted-foreground ${isIdea || isGiftCard ? "whitespace-pre-line" : longDescription && !showAll ? "line-clamp-3" : ""}`}>
            {item.description}
          </p>
        )}
        {longDescription && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowAll(!showAll);
            }}
            className="py-1.5 text-sm font-medium text-primary"
          >
            {showAll ? "Show less" : "Read more"}
          </button>
        )}
        {!item.description && isOwner && !isIdea && !isGiftCard && (
          <p className="mt-2 text-sm text-muted-foreground">No description yet. Tap to add one</p>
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
              {!isOwner && !infoLink ? <ShoppingBag className="h-4 w-4" /> : <ExternalLink className="h-4 w-4" />}
              {(() => {
                if (isIdea) return "See an example";
                if (infoLink) return "See product info";
                if (!isOwner) return linkStore ? `Buy at ${linkStore}` : "Buy online";
                return linkStore ? `View at ${linkStore}` : "View product";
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
