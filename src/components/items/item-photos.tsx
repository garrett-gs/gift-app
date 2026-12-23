"use client";

import { useState } from "react";
import { GiftIcon, Maximize2 } from "lucide-react";
import { PhotoViewer } from "@/components/items/photo-viewer";

// An item's pictures, uncropped (swipe when there are several). Tap one to see
// it full screen.
export function ItemPhotos({ images, name }: { images: string[]; name: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [broken, setBroken] = useState<string[]>([]);
  const working = images.filter((src) => !broken.includes(src));

  function markBroken(src: string) {
    setBroken((prev) => (prev.includes(src) ? prev : [...prev, src]));
  }

  if (working.length === 0) {
    return (
      <div className="flex h-28 flex-col items-center justify-center gap-1 bg-muted text-muted-foreground">
        <GiftIcon className="h-7 w-7" />
        <p className="text-xs">{images.length ? "The picture won't load" : "No picture"}</p>
      </div>
    );
  }

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <div className="flex snap-x gap-1 overflow-x-auto scrollbar-hide">
        {working.map((src, i) => (
          <button
            key={src}
            type="button"
            onClick={() => setOpen(src)}
            aria-label={
              working.length === 1
                ? `See the whole picture of ${name}`
                : `See picture ${i + 1} of ${working.length} for ${name}`
            }
            className={`relative bg-white ${working.length === 1 ? "w-full" : "w-[80%] shrink-0 snap-start"}`}
          >
            <img
              src={src}
              alt=""
              // Some stores refuse to show their pictures when told the request came from another site
              referrerPolicy="no-referrer"
              // It can fail before the page is ready to hear about it
              ref={(img) => {
                if (img?.complete && img.naturalWidth === 0) markBroken(src);
              }}
              onError={() => markBroken(src)}
              className="h-72 w-full object-contain"
            />
            <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white">
              <Maximize2 className="h-4 w-4" />
            </span>
          </button>
        ))}
      </div>
      <PhotoViewer src={open} name={name} onClose={() => setOpen(null)} />
    </div>
  );
}
