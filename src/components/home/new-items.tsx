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
  const newest = Date.parse(shown[0].created_at);
  const hasNew = shown.some((i) => i.isNew);

  useEffect(() => {
    // If this fails the bubble simply stays until next time
    if (hasNew) markPersonSeen(personId, newest).catch(() => {});
  }, [personId, newest, hasNew]);

  return (
    <ul className="space-y-3">
      {shown.map((item) => (
        <li key={item.id}>
          <Link
            href={`/registries/${item.registry.slug}`}
            className="flex items-center gap-4 rounded-xl border bg-card p-3 transition-colors hover:bg-muted/50"
          >
            {item.image_url ? (
              <img
                src={item.image_url}
                alt=""
                className="h-20 w-20 shrink-0 rounded-lg object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-muted">
                <Gift className="h-7 w-7 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-medium line-clamp-2">{item.name}</p>
              {item.price != null && (
                <p className="text-sm">${Number(item.price).toFixed(2)}</p>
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
