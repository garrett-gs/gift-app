"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OpenLink } from "@/components/items/open-link";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ImageUpload } from "@/components/items/image-upload";
import { BarcodeScanner } from "@/components/items/barcode-scanner";
import { StorePicker } from "@/components/items/store-picker";
import { CategoryFields } from "@/components/items/category-fields";
import { PriceFields } from "@/components/items/price-fields";
import { WantMeter } from "@/components/items/want-meter";
import { buildNotes, parseNotes } from "@/lib/item-details";
import { fromPrices, toPrices } from "@/lib/prices";
import type { RegistryItem } from "@/lib/types";

interface ItemFormProps {
  item?: RegistryItem;
  action: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
  submitLabel: string;
  onSuccess?: () => void;
}

export function ItemForm({ item, action, submitLabel, onSuccess }: ItemFormProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(!!item);
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [scrapeFailed, setScrapeFailed] = useState(false);
  const [detectedSizes, setDetectedSizes] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState(item?.image_url || "");
  const [details, setDetails] = useState(() => parseNotes(item?.notes));

  // Form field state for barcode auto-fill
  const [name, setName] = useState(item?.name || "");
  const [description, setDescription] = useState(item?.description || "");
  const [prices, setPrices] = useState(() => toPrices(item?.price, item?.regular_price));
  const [priority, setPriority] = useState(item?.priority ?? 3);
  const [url, setUrl] = useState(item?.url || "");
  const [onlineStore, setOnlineStore] = useState("");

  const router = useRouter();

  const setCategory = (category: string) => setDetails((prev) => ({ ...prev, category }));

  function handleProductFound(product: {
    name: string;
    description?: string;
    price?: number;
    regularPrice?: number;
    imageUrl?: string;
    url?: string;
    store?: string;
  }) {
    if (product.name) setName(product.name);
    if (product.description) setDescription(product.description);
    if (product.price) setPrices(toPrices(product.price, product.regularPrice));
    if (product.imageUrl) setImageUrl(product.imageUrl);
    if (product.url) {
      setUrl(product.url);
      setOnlineStore(product.store || "");
      // Fill in what the barcode didn't have from the store's page
      if (!product.imageUrl || !product.description) fetchUrlMetadata(product.url);
    }
    setShowDetails(true);
  }

  async function fetchUrlMetadata(productUrl: string, force = false) {
    if (!productUrl || !productUrl.startsWith("http")) return;
    setFetchingUrl(true);
    setScrapeFailed(false);
    let gotSomething = false;
    try {
      const res = await fetch("/api/scrape-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: productUrl }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.image) {
          // Don't swap out a photo they took
          setImageUrl((prev: string) => (force || !prev) ? data.image : prev);
          gotSomething = true;
        }
        if (data.title) { setName((prev: string) => (force || !prev) ? data.title : prev); gotSomething = true; }
        if (data.description) {
          setDescription((prev: string) => (force || !prev) ? data.description : prev);
          gotSomething = true;
          // Description lives inside "More details" — expand it so the user sees it filled in.
          setShowDetails(true);
        }
        if (data.price) {
          setPrices((prev) =>
            force || (!prev.sale && !prev.regular) ? toPrices(data.price, data.regularPrice) : prev
          );
          gotSomething = true;
        }
        if (data.category) {
          // Looking up the link again shouldn't undo a category already picked
          setDetails((prev) =>
            force || prev.category === "general" ? { ...prev, category: data.category } : prev
          );
        }
        if (data.availableSizes && data.availableSizes.length > 0) {
          setDetectedSizes(data.availableSizes);
        }
      }
    } catch {
      // Silently fail — user can still fill in manually
    }
    setFetchingUrl(false);
    if (!gotSomething) setScrapeFailed(true);
  }

  // Auto-fetch when editing an item that has a URL but no image
  useEffect(() => {
    if (item?.url && !item?.image_url && url.startsWith("http")) {
      fetchUrlMetadata(url);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSubmit(formData: FormData) {
    formData.set("imageUrl", imageUrl);
    formData.set("notes", buildNotes(details));
    const { price, regularPrice } = fromPrices(prices);
    formData.set("price", price);
    formData.set("priority", String(priority));
    formData.set("regularPrice", regularPrice);

    setPending(true);
    setError(null);
    const result = await action(formData);
    setPending(false);

    if (!result.success) {
      setError(result.error || "Something went wrong");
    } else {
      onSuccess?.();
      router.refresh();
    }
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      {/* Quick actions row */}
      <div className="flex gap-2">
        <div className="flex-1">
          <BarcodeScanner onProductFound={handleProductFound} />
        </div>
      </div>

      {/* Photo - always visible */}
      <ImageUpload
        currentImageUrl={imageUrl || null}
        onImageUploaded={setImageUrl}
        onProductIdentified={(product) => {
          if (product.name) setName(product.name);
          if (product.price) setPrices(toPrices(product.price, product.regularPrice));
          if (product.description) setDescription(product.description);
          if (product.category) setCategory(product.category);
          if (product.url) {
            setUrl(product.url);
            // If we got a product page URL, scrape it for the real image/price
            fetchUrlMetadata(product.url, true);
          }
          setShowDetails(true);
        }}
      />
      {imageUrl && url && (
        <p className="text-xs text-muted-foreground -mt-2">
          Tip: If this isn&apos;t the right color or style, screenshot the one you want and tap &quot;Replace&quot;
        </p>
      )}

      <CategoryFields details={details} onChange={setDetails} storeSizes={detectedSizes} />

      {/* Name - always visible */}
      <div className="space-y-1">
        <Label htmlFor="name">What is it?</Label>
        <Input
          id="name"
          name="name"
          placeholder="e.g., Blue Nike Running Shoes"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoComplete="off"
        />
      </div>

      <PriceFields prices={prices} onChange={setPrices} />

      <div className="space-y-1">
        <Label>How much do you want it?</Label>
        <WantMeter level={priority} onChange={setPriority} />
      </div>

      {/* Link - always visible, auto-fetches product info */}
      <div className="space-y-1">
        <Label htmlFor="url">Link (optional)</Label>
        <div className="relative">
          <Input
            id="url"
            name="url"
            type="url"
            placeholder="Paste product URL..."
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setOnlineStore("");
            }}
            autoComplete="off"
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text");
              if (pasted.startsWith("http")) {
                // Force overwrite — pasting a new URL means new product
                setTimeout(() => fetchUrlMetadata(pasted, true), 100);
              }
            }}
            onBlur={() => {
              if (url.startsWith("http") && !fetchingUrl) {
                fetchUrlMetadata(url);
              }
            }}
            onFocus={() => setScrapeFailed(false)}
          />
          {fetchingUrl && (
            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
        </div>
        <OpenLink url={url} />
        {fetchingUrl && (
          <p className="text-xs text-muted-foreground">Fetching product info...</p>
        )}
        {!fetchingUrl && scrapeFailed && (
          <p className="text-xs text-muted-foreground">
            Couldn&apos;t fetch info from this link — you can still fill it in manually.
          </p>
        )}
        {!fetchingUrl && !scrapeFailed && url.startsWith("http") && (!imageUrl || !description) && (
          <button
            type="button"
            onClick={() => fetchUrlMetadata(url)}
            className="text-xs text-primary hover:underline"
          >
            Fill in the missing details from the link
          </button>
        )}
      </div>

      {/* Toggle for more details */}
      <button
        type="button"
        onClick={() => setShowDetails(!showDetails)}
        className="flex w-full items-center justify-center gap-1 rounded-lg py-2 text-sm text-muted-foreground hover:text-foreground"
      >
        {showDetails ? (
          <>Less details <ChevronUp className="h-4 w-4" /></>
        ) : (
          <>More details <ChevronDown className="h-4 w-4" /></>
        )}
      </button>

      {/* Collapsible details */}
      {/* Hidden, not removed, so "Less details" doesn't drop what was entered */}
      <div className={showDetails ? "space-y-4 border-t pt-4" : "hidden"}>
        <div className="space-y-1">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            name="description"
            placeholder="Any details..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="quantityDesired">Quantity</Label>
            <Input
              id="quantityDesired"
              name="quantityDesired"
              type="number"
              min="1"
              max="99"
              defaultValue={item?.quantity_desired ?? 1}
            />
          </div>
        </div>

        {/* Store location */}
        <div className="space-y-2">
          <Label>Seen in a store? (optional)</Label>
          <StorePicker
            defaultStoreName={item?.store_name || ""}
            defaultStoreAddress={item?.store_address || ""}
            defaultLat={item?.store_lat}
            defaultLng={item?.store_lng}
            onlineStore={onlineStore}
          />
          <p className="text-xs text-muted-foreground">
            Subscribers near this store will be alerted
          </p>
        </div>

        <div className="space-y-1">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            name="notes"
            placeholder="Anything else to know..."
            value={details.notes}
            onChange={(e) => setDetails((prev) => ({ ...prev, notes: e.target.value }))}
            rows={2}
          />
        </div>
      </div>

      <input type="hidden" name="currency" value="USD" />

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving..." : submitLabel}
      </Button>
    </form>
  );
}
