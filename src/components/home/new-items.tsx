"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Gift } from "lucide-react";
import { markPersonSeen } from "@/actions/seen";
import { timeAgo } from "@/lib/time-ago";
import type { NewItem } from "@/lib/whats-new";

export function NewItems({ personId, items }: { personId: string; items: NewItem[] }) {
  // Keep the "New" labels from when the page opened; marking them seen
  // re-renders this page with them already cleared.
  const [shown] = useState(items);
  const [broken, setBroken] = useState<string[]>([]);
  const newest = Date.parse(shown[0].created_at);
  const hasNew = shown.some((i) => i.isNew);

  function markBroken(id: string) {
    setBroken((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }

  useEffect(() => {
    // If this fails the bubble simply stays until next time
    if (hasNew) markPersonSeen(personId, newest).catch(() => {});
  }, [personId, newest, hasNew]);

  return (
    <ul className="space-y-3">
      {shown.map((item) => (
        <li key={item.id}>
          <Link
            href={`/registries/${item.registry.slug}#item-${item.id}`}
            className="flex items-center gap-4 rounded-xl border bg-card p-3 transition-colors hover:bg-muted/50"
          >
            {item.image_url && !broken.includes(item.id) ? (
              <img
                src={item.image_url}
                alt=""
                referrerPolicy="no-referrer"
                // It can fail before the page is ready to hear about it
                ref={(img) => {
                  if (img?.complete && img.naturalWidth === 0) markBroken(item.id);
                }}
                onError={() => markBroken(item.id)}
                className="h-28 w-28 shrink-0 rounded-lg bg-white object-contain"
              />
            ) : (
              <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-lg bg-muted">
                <Gift className="h-7 w-7 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-medium line-clamp-2">{item.name}</p>
              {(item.price != null || item.store) && (
                <p className="text-sm">
                  {[item.price != null && `$${Number(item.price).toFixed(2)}`, item.store]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {item.description && (
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                  {item.description}
                </p>
              )}
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {item.registry.title} ·{" "}
                <span suppressHydrationWarning>{timeAgo(item.created_at)}</span>
              </p>
            </div>
            {item.isNew && (
              <span className="shrink-0 rounded-full bg-pink-600 px-2 py-0.5 text-xs font-semibold text-white">
                New
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
