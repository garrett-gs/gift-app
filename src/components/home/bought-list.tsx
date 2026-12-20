"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Clock } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { markBoughtSeen } from "@/actions/seen";
import { timeAgo } from "@/lib/time-ago";
import type { BoughtEvent } from "@/lib/bought-news";

function Row({ event }: { event: BoughtEvent }) {
  const name = event.mine ? "You" : event.buyer?.display_name || "Someone";
  const verb = event.bought
    ? "bought"
    : event.mine
      ? "are planning to buy"
      : "is planning to buy";
  return (
    <li>
      <Link
        href={`/registries/${event.registry.slug}`}
        className="flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:bg-muted/50"
      >
        <Avatar className="h-11 w-11 shrink-0">
          {event.buyer?.avatar_url && <AvatarImage src={event.buyer.avatar_url} alt="" />}
          <AvatarFallback>{name[0]?.toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <span className="font-semibold">{name}</span> {verb}{" "}
            <span className="font-semibold">{event.itemName}</span>
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {event.registry.title} ·{" "}
            <span suppressHydrationWarning>{timeAgo(event.at)}</span>
          </p>
        </div>
        {event.bought ? (
          <Check className="h-5 w-5 shrink-0 text-green-700" strokeWidth={3} aria-label="Bought" />
        ) : (
          <Clock className="h-5 w-5 shrink-0 text-amber-700" strokeWidth={2.5} aria-label="Planning" />
        )}
      </Link>
    </li>
  );
}

export function BoughtList({ personId, events }: { personId: string; events: BoughtEvent[] }) {
  // Keep "New since you last looked" from when the page opened
  const [shown] = useState(events);
  const fresh = shown.filter((e) => e.isNew);
  const earlier = shown.filter((e) => !e.isNew);
  const newest = Math.max(...shown.map((e) => Date.parse(e.at)));

  useEffect(() => {
    // If this fails the bubble simply stays until next time
    if (fresh.length) markBoughtSeen(personId, newest).catch(() => {});
  }, [personId, newest, fresh.length]);

  return (
    <div className="space-y-6">
      {fresh.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold">New since you last looked</h2>
          <ul className="space-y-3">
            {fresh.map((e) => (
              <Row key={e.id} event={e} />
            ))}
          </ul>
        </section>
      )}
      {earlier.length > 0 && (
        <section>
          {fresh.length > 0 && <h2 className="mb-3 text-sm font-semibold">Earlier</h2>}
          <ul className="space-y-3">
            {earlier.map((e) => (
              <Row key={e.id} event={e} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
