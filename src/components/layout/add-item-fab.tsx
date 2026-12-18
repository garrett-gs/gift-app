"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

// Floating "+" that sits above the mobile tab bar (bottom-right corner) and
// stays put while scrolling.
export const FAB_CLASSES =
  "fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-black/20 transition-transform active:scale-95 hover:bg-primary/90 bottom-[calc(env(safe-area-inset-bottom,0px)+5rem)] md:right-8 md:bottom-8";

// App-wide add button. Registry pages render their own (owner-only) button
// that adds straight to that registry, so this one hides there.
export function AddItemFab() {
  const pathname = usePathname();
  if (pathname.startsWith("/add-item") || /^\/registries\/(?!new(?:\/|$))[^/]+/.test(pathname)) {
    return null;
  }
  return (
    <Link href="/add-item" aria-label="Add an item" className={cn(FAB_CLASSES)}>
      <Plus className="h-7 w-7" strokeWidth={2.5} />
    </Link>
  );
}
