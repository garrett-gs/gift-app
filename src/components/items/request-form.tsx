"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WantMeter } from "@/components/items/want-meter";
import { OpenLink } from "@/components/items/open-link";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { resizeImage } from "@/lib/resize-image";
import { MAX_REQUEST_IMAGES, type RequestInput } from "@/lib/validators/request";
import type { ActionResult, RegistryItem } from "@/lib/types";

interface RequestFormProps {
  kind: "idea" | "gift_card";
  item?: RegistryItem;
  save: (input: RequestInput) => Promise<ActionResult>;
  submitLabel: string;
  onSuccess: () => void;
}

export function RequestForm({ kind, item, save, submitLabel, onSuccess }: RequestFormProps) {
  const isIdea = kind === "idea";
  const [name, setName] = useState(item?.name || "");
  const [description, setDescription] = useState(item?.description || "");
  const [price, setPrice] = useState(item?.price != null ? String(item.price) : "");
  const [priority, setPriority] = useState(item?.priority ?? 3);
  const [url, setUrl] = useState(item?.url || "");
  const [images, setImages] = useState<string[]>(item?.image_urls || []);
  const [uploading, setUploading] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (picked.length === 0) return;

    const files = picked.slice(0, MAX_REQUEST_IMAGES - images.length);
    setError(
      files.length < picked.length ? `You can add up to ${MAX_REQUEST_IMAGES} pictures.` : null
    );
    setUploading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");

      const stamp = Date.now();
      const results = await Promise.all(
        files.map(async (original, i) => {
          const file = await resizeImage(original);
          const path = `${user.id}/${stamp}-${i}.${file.name.split(".").pop()}`;
          const { data, error } = await supabase.storage
            .from("item-images")
            .upload(path, file, { cacheControl: "3600", upsert: false });
          if (error) return null;
          return supabase.storage.from("item-images").getPublicUrl(data.path).data.publicUrl;
        })
      );
      const uploaded = results.filter((u): u is string => !!u);
      setImages((prev) => [...prev, ...uploaded]);
      if (uploaded.length < files.length) {
        setError("Some pictures didn't upload. Please try those again.");
      }
    } catch {
      setError("Pictures didn't upload. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await save({
        kind,
        name,
        description,
        price: price === "" ? null : Number(price),
        priority,
        url: url.trim(),
        imageUrls: images,
      });
      if (result.success) onSuccess();
      else setError(result.error);
    } catch {
      setError("Couldn't save. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1">
        <Label htmlFor="request-name">{isIdea ? "What would you like?" : "Where from?"}</Label>
        <Input
          id="request-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={isIdea ? "e.g., A warm winter coat" : "e.g., Target, or a favorite restaurant"}
          maxLength={180}
          required
          autoComplete="off"
        />
      </div>

      {isIdea && (
        <div className="space-y-2">
          <Label>Pictures of what you have in mind (optional)</Label>
          <div className="grid grid-cols-3 gap-2">
            {images.map((src, i) => (
              <div key={src} className="relative">
                <img
                  src={src}
                  alt={`Picture ${i + 1}`}
                  className="aspect-square w-full rounded-lg border object-cover"
                />
                <button
                  type="button"
                  aria-label={`Remove picture ${i + 1}`}
                  onClick={() => setImages((prev) => prev.filter((u) => u !== src))}
                  className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
            {images.length < MAX_REQUEST_IMAGES && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-muted-foreground hover:bg-muted/50"
              >
                {uploading ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <ImagePlus className="h-6 w-6" />
                )}
                {uploading ? "Uploading..." : "Add pictures"}
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFiles}
          />
        </div>
      )}

      <div className="space-y-1">
        <Label htmlFor="request-details">
          {isIdea ? "Size, color, anything that helps (optional)" : "Note (optional)"}
        </Label>
        <Textarea
          id="request-details"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={
            isIdea ? "e.g., Size medium, navy or black, with a hood" : "e.g., Saving up for a new chair"
          }
          maxLength={1000}
          rows={3}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="request-price">
          {isIdea ? "About how much? (optional)" : "Amount (optional)"}
        </Label>
        <Input
          id="request-price"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder={isIdea ? "0.00" : "Leave blank for any amount"}
          autoComplete="off"
        />
      </div>

      <div className="space-y-1">
        <Label>How much do you want it?</Label>
        <WantMeter level={priority} onChange={setPriority} />
      </div>

      <div className="space-y-1">
        <Label htmlFor="request-url">
          {isIdea ? "Link to an example (optional)" : "Link to buy it (optional)"}
        </Label>
        <Input
          id="request-url"
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://..."
          autoComplete="off"
        />
        <OpenLink url={url} />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" className="h-12 w-full text-base" disabled={pending || uploading}>
        {pending ? "Saving..." : submitLabel}
      </Button>
    </form>
  );
}
