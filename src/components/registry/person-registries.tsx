"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Gift } from "lucide-react";
import { markBoughtSeen, markPersonSeen } from "@/actions/seen";

export type PersonRegistry = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  occasion: string | null; // already worded, like "Birthday"
  date: string | null;
  isFollowing: boolean;
  newCount: number;
  boughtCount: number; // bought or planned by others
};

export function PersonRegistries({
  personId,
  registries,
  newestItem,
  newestBought,
}: {
  personId: string;
  registries: PersonRegistry[];
  // Times of the newest things counted, so opening this page clears the bubbles
  newestItem: number;
  newestBought: number;
}) {
  // Keep the counts from when the page opened; marking them seen re-renders
  // this page with them already cleared.
  const [counts] = useState(
    () => new Map(registries.map((r) => [r.id, { added: r.newCount, bought: r.boughtCount }]))
  );
  const hasNew = registries.some((r) => r.newCount > 0);
  const hasBought = registries.some((r) => r.boughtCount > 0);

  useEffect(() => {
    // If this fails the bubble simply stays until next time
    async function markSeen() {
      // One at a time: each saves a cookie
      if (hasNew) await markPersonSeen(personId, newestItem);
      if (hasBought) await markBoughtSeen(personId, newestBought);
    }
    markSeen().catch(() => {});
  }, [personId, newestItem, newestBought, hasNew, hasBought]);

  return (
    <ul className="space-y-3">
      {registries.map((reg) => {
        const { added, bought } = counts.get(reg.id) ?? { added: 0, bought: 0 };
        return (
          <li
            key={reg.id}
            className="flex items-center rounded-xl border bg-card transition-colors hover:bg-muted/50"
          >
            <Link
              href={`/registries/${reg.slug}`}
              className="flex min-w-0 flex-1 items-center gap-4 p-4"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                <Gift className="h-6 w-6 text-primary" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold leading-tight">{reg.title}</span>
                {(reg.occasion || reg.date) && (
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    {reg.occasion}
                    {reg.date && (
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {reg.date}
                      </span>
                    )}
                  </span>
                )}
                {reg.description && (
                  <span className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                    {reg.description}
                  </span>
                )}
                {(added > 0 || bought > 0) && (
                  <span className="mt-1.5 flex flex-wrap gap-1.5 text-xs font-semibold text-white">
                    {added > 0 && (
                      <span className="rounded-full bg-pink-600 px-2 py-0.5">{added} new</span>
                    )}
                    {bought > 0 && (
                      <span className="rounded-full bg-green-700 px-2 py-0.5">
                        {bought} bought or planned
                      </span>
                    )}
                  </span>
                )}
              </span>
              {!reg.isFollowing && (
                <span className="shrink-0 text-xs text-muted-foreground">Not following</span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
