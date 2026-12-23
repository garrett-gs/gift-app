"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { DialogOverlay, DialogPortal } from "@/components/ui/dialog";

// The whole picture, filling the screen. Tap it to zoom in and drag around.
export function PhotoViewer({
  src,
  name,
  onClose,
}: {
  src: string | null;
  name: string;
  onClose: () => void;
}) {
  return (
    <DialogPrimitive.Root open={!!src} onOpenChange={(open) => !open && onClose()}>
      <DialogPortal>
        <DialogOverlay className="bg-black/90" />
        <DialogPrimitive.Popup
          className="fixed inset-0 z-50 flex flex-col text-white outline-none"
          style={{
            paddingTop: "env(safe-area-inset-top)",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
        >
          <div className="flex shrink-0 items-center gap-3 p-3 pl-4">
            <DialogPrimitive.Title className="line-clamp-2 min-w-0 flex-1 font-semibold leading-tight">
              {name}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close picture"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/20"
            >
              <XIcon className="h-6 w-6" />
            </DialogPrimitive.Close>
          </div>
          {src && <ZoomablePhoto key={src} src={src} name={name} />}
        </DialogPrimitive.Popup>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}

function ZoomablePhoto({ src, name }: { src: string; name: string }) {
  const [zoomed, setZoomed] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const spot = useRef({ x: 0.5, y: 0.5 });

  // Keep the spot they tapped in the middle
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !zoomed) return;
    el.scrollLeft = spot.current.x * el.scrollWidth - el.clientWidth / 2;
    el.scrollTop = spot.current.y * el.scrollHeight - el.clientHeight / 2;
  }, [zoomed]);

  function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    // Pressing Enter on the button has no position (detail is 0)
    spot.current = e.detail
      ? { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height }
      : { x: 0.5, y: 0.5 };
    setZoomed(!zoomed);
  }

  return (
    <>
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <button
          type="button"
          onClick={toggle}
          aria-label={zoomed ? "Zoom out" : "Zoom in"}
          className={`block ${zoomed ? "h-[250%] w-[250%] cursor-zoom-out" : "h-full w-full cursor-zoom-in"}`}
        >
          <img
            src={src}
            alt={name}
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain"
          />
        </button>
      </div>
      <p className="shrink-0 p-3 text-center text-xs text-white/80">
        {zoomed ? "Drag to look around, tap to zoom out" : "Tap the picture to zoom in"}
      </p>
    </>
  );
}
