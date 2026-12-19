"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

// Swipeable row of pictures; tap one to see it full size.
export function IdeaPhotos({ images, name }: { images: string[]; name: string }) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <div className="flex snap-x gap-1 overflow-x-auto scrollbar-hide">
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            onClick={() => setOpen(src)}
            aria-label={`See picture ${i + 1} of ${images.length} for ${name}`}
            className={images.length === 1 ? "w-full" : "w-[70%] shrink-0 snap-start"}
          >
            <img src={src} alt="" className="h-40 w-full object-cover" />
          </button>
        ))}
      </div>
      <Dialog open={!!open} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogTitle className="pr-8">{name}</DialogTitle>
          {open && (
            <img src={open} alt={name} className="max-h-[70vh] w-full rounded-lg object-contain" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
