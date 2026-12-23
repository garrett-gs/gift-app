"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OpenLink } from "@/components/items/open-link";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImageUpload } from "@/components/items/image-upload";
import { BarcodeScanner } from "@/components/items/barcode-scanner";
import { CategoryFields } from "@/components/items/category-fields";
import { WantMeter } from "@/components/items/want-meter";
import { PriceFields } from "@/components/items/price-fields";
import { KindPicker, type ItemKind } from "@/components/items/kind-picker";
import { RequestForm } from "@/components/items/request-form";
import { buildNotes, parseNotes } from "@/lib/item-details";
import { NO_PRICES, fromPrices, toPrices } from "@/lib/prices";
import { addItem } from "@/actions/items";
import { addRequest } from "@/actions/requests";

interface QuickAddItemProps {
  registries: {
    id: string;
    title: string;
    slug: string;
    occasion: string | null;
  }[];
  sharedUrl: string;
  sharedTitle: string;
  allowRequests?: boolean;
}

export function QuickAddItem({
  registries,
  sharedUrl,
  sharedTitle,
  allowRequests = false,
}: QuickAddItemProps) {
  const [name, setName] = useState(sharedTitle);
  const [description, setDescription] = useState("");
  const [onlineStore, setOnlineStore] = useState("");
  const [prices, setPrices] = useState(NO_PRICES);
  const [details, setDetails] = useState(() => parseNotes(""));
  const [storeSizes, setStoreSizes] = useState<string[]>([]);
  const [priority, setPriority] = useState(3);
  const [url, setUrl] = useState(sharedUrl);
  const [imageUrl, setImageUrl] = useState("");
  const [registryId, setRegistryId] = useState(registries[0]?.id || "");
  const [kind, setKind] = useState<ItemKind>("item");
  const [pending, setPending] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [scrapeFailed, setScrapeFailed] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const setCategory = (category: string) => setDetails((prev) => ({ ...prev, category }));

  // Auto-fetch product details from shared URL
  useEffect(() => {
    if (sharedUrl && sharedUrl.startsWith("http")) {
      fetchFromUrl(sharedUrl);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // What a barcode already told us (`known`) is kept over what the page says
  async function fetchFromUrl(
    productUrl: string,
    known: { name?: string; description?: string; imageUrl?: string } = {}
  ) {
    setFetching(true);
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
        // Otherwise overwrite with scraped data — this is the source of truth
        if (data.title) { if (!known.name) setName(data.title); gotSomething = true; }
        if (data.description) {
          if (!known.description) setDescription(data.description);
          gotSomething = true;
        }
        if (data.price) { setPrices(toPrices(data.price, data.regularPrice)); gotSomething = true; }
        if (data.category) setCategory(data.category);
        if (data.availableSizes?.length > 0) setStoreSizes(data.availableSizes);
        if (data.image) { if (!known.imageUrl) setImageUrl(data.image); gotSomething = true; }
      }
    } catch {
      // Silently fail — user can still fill in manually
    }
    setFetching(false);
    if (!gotSomething) setScrapeFailed(true);
  }

  function showAdded() {
    setAdded(true);
    const reg = registries.find((r) => r.id === registryId);
    setTimeout(() => {
      router.push(`/registries/${reg?.slug || ""}`);
    }, 1500);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!registryId) {
      setError("Please select a registry");
      return;
    }
    if (!name) {
      setError("Please enter an item name");
      return;
    }

    setPending(true);
    setError(null);

    const formData = new FormData();
    formData.set("name", name);
    formData.set("description", description);
    formData.set("storeName", onlineStore);
    const { price, regularPrice } = fromPrices(prices);
    formData.set("price", price);
    formData.set("regularPrice", regularPrice);
    formData.set("notes", buildNotes(details));
    formData.set("url", url);
    formData.set("imageUrl", imageUrl);
    formData.set("priority", String(priority));
    formData.set("quantityDesired", "1");
    formData.set("currency", "USD");

    const result = await addItem(registryId, formData);
    setPending(false);

    if (result.success) {
      showAdded();
    } else {
      setError(result.error);
    }
  }

  if (added) {
    return (
      <div className="flex flex-col items-center py-12 text-center">
        <div className="rounded-full bg-green-100 p-4">
          <Check className="h-8 w-8 text-green-600" />
        </div>
        <p className="mt-4 text-lg font-semibold">Added to registry!</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Redirecting to your registry...
        </p>
      </div>
    );
  }

  if (registries.length === 0) {
    return (
      <div className="rounded-lg border border-dashed px-6 py-12 text-center">
        <Gift className="mx-auto h-10 w-10 text-muted-foreground" />
        <p className="mt-3 font-semibold">No registries yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Create a registry first, then you can add items to it.
        </p>
        <Button className="mt-4" onClick={() => router.push("/registries/new")}>
          Create Registry
        </Button>
      </div>
    );
  }

  const registrySelect = (
    <div className="space-y-2">
      <Label>Add to</Label>
      <Select value={registryId} onValueChange={(val) => setRegistryId(val || registryId)}>
        <SelectTrigger>
          <SelectValue placeholder="Select registry" />
        </SelectTrigger>
        <SelectContent>
          {registries.map((reg) => (
            <SelectItem key={reg.id} value={reg.id}>
              {reg.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  if (kind !== "item") {
    return (
      <div className="space-y-4">
        <KindPicker value={kind} onChange={setKind} />
        {registrySelect}
        <RequestForm
          key={kind}
          kind={kind}
          save={(input) => addRequest(registryId, input)}
          submitLabel={kind === "idea" ? "Add Idea" : "Add Gift Card"}
          onSuccess={showAdded}
        />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {allowRequests && !sharedUrl && <KindPicker value={kind} onChange={setKind} />}
      {registrySelect}

      {/* Scan a barcode (in a store) — not needed when a link was shared in */}
      {!sharedUrl && (
        <BarcodeScanner
          onProductFound={(product) => {
            if (product.name) setName(product.name);
            setDescription(product.description || "");
            if (product.price) setPrices(toPrices(product.price, product.regularPrice));
            if (product.imageUrl) setImageUrl(product.imageUrl);
            if (product.url) {
              setUrl(product.url);
              setOnlineStore(product.store || "");
              // Pull the store page for whatever the barcode didn't have
              if (!product.price || !product.imageUrl || !product.description) {
                fetchFromUrl(product.url, product);
              }
            }
          }}
        />
      )}

      {/* Loading state */}
      {fetching && (
        <div className="flex items-center gap-2 rounded-lg bg-muted px-4 py-3">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="text-sm text-muted-foreground">
            Fetching product details...
          </span>
        </div>
      )}

      {/* Image */}
      {imageUrl && (
        <img
          src={imageUrl}
          alt={name}
          className="h-48 w-full rounded-lg border object-cover"
        />
      )}
      {!imageUrl && !fetching && (
        <ImageUpload
          onImageUploaded={setImageUrl}
          onProductIdentified={(product) => {
            if (product.name && !name) setName(product.name);
            if (product.description && !description) setDescription(product.description);
            if (product.price && !prices.sale && !prices.regular) {
              setPrices(toPrices(product.price, product.regularPrice));
            }
            if (product.category) setCategory(product.category);
            if (product.url && !url) setUrl(product.url);
          }}
        />
      )}

      <CategoryFields details={details} onChange={setDetails} storeSizes={storeSizes} />

      {/* Name */}
      <div className="space-y-1">
        <Label>What is it?</Label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Product name"
          required
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="quick-description">Description</Label>
        <Textarea
          id="quick-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Color, style, any details..."
          maxLength={1000}
          rows={3}
        />
      </div>

      <PriceFields prices={prices} onChange={setPrices} />

      <div className="space-y-1">
        <Label>How much do you want it?</Label>
        <WantMeter level={priority} onChange={setPriority} />
      </div>

      {/* URL */}
      <div className="space-y-1">
        <Label>Link</Label>
        <Input
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setOnlineStore("");
          }}
          placeholder="Product URL"
        />
        <OpenLink url={url} />
        {!fetching && scrapeFailed && (
          <p className="text-xs text-muted-foreground">
            Couldn&apos;t fetch info from this link — you can still fill it in manually.
          </p>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="submit" className="w-full h-12 text-base" disabled={pending}>
        {pending ? "Adding..." : "Add to Registry"}
      </Button>
    </form>
  );
}
