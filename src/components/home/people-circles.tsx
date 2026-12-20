import Link from "next/link";
import { Gift, Plus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MAX_FAVORITE_PEOPLE } from "@/lib/favorites";
import { cn } from "@/lib/utils";
import type { PersonUpdates } from "@/lib/whats-new";

// Hearted people first, in the order they were hearted. Spare spots go to
// other people the user follows, those with new things first.
function pickPeople(
  updates: PersonUpdates[],
  favoriteIds: string[],
  boughtCounts: Record<string, number>
) {
  const hasNews = (u: PersonUpdates) => u.newCount > 0 || (boughtCounts[u.person.id] || 0) > 0;
  const rank = (u: PersonUpdates) => {
    const i = favoriteIds.indexOf(u.person.id);
    return i === -1 ? favoriteIds.length : i;
  };
  return [...updates]
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        Number(hasNews(b)) - Number(hasNews(a)) ||
        (b.items[0]?.created_at || "").localeCompare(a.items[0]?.created_at || "") ||
        a.person.display_name.localeCompare(b.person.display_name)
    )
    .slice(0, MAX_FAVORITE_PEOPLE);
}

export function PeopleCircles({
  updates,
  favoriteIds,
  boughtCounts,
}: {
  updates: PersonUpdates[];
  favoriteIds: string[];
  // Gifts others bought for each person since this user last looked
  boughtCounts: Record<string, number>;
}) {
  const people = pickPeople(updates, favoriteIds, boughtCounts);

  return (
    <div className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-6">
      {people.map(({ person, items, newCount }) => {
        const initials = person.display_name
          .split(" ")
          .map((n) => n[0])
          .join("")
          .toUpperCase()
          .slice(0, 2);
        const bought = boughtCounts[person.id] || 0;
        const href =
          newCount > 0 || (items.length > 0 && bought === 0)
            ? `/people/${person.id}/new`
            : bought > 0
              ? `/people/${person.id}/bought`
              : `/people/${person.id}`;
        return (
          <Link
            key={person.id}
            href={href}
            aria-label={[
              person.display_name,
              newCount > 0 && `${newCount} new`,
              bought > 0 && `${bought} gift${bought === 1 ? "" : "s"} bought`,
            ]
              .filter(Boolean)
              .join(", ")}
            className="flex min-w-0 flex-col items-center gap-2"
          >
            <span className="relative">
              <Avatar
                className={cn(
                  "h-24 w-24",
                  newCount > 0
                    ? "ring-[3px] ring-pink-600 ring-offset-2 ring-offset-background"
                    : bought > 0 &&
                        "ring-[3px] ring-green-700 ring-offset-2 ring-offset-background"
                )}
              >
                {person.avatar_url && <AvatarImage src={person.avatar_url} alt="" />}
                <AvatarFallback className="text-2xl">{initials}</AvatarFallback>
              </Avatar>
              {newCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-8 min-w-8 items-center justify-center rounded-full border-2 border-background bg-pink-600 px-1.5 text-sm font-bold text-white">
                  {newCount > 99 ? "99+" : newCount}
                  <span className="sr-only"> new from</span>
                </span>
              )}
              {bought > 0 && (
                <span
                  className={cn(
                    "absolute -top-1 flex h-8 min-w-8 items-center justify-center gap-0.5 rounded-full border-2 border-background bg-green-700 px-1.5 text-sm font-bold text-white",
                    newCount > 0 ? "-left-1" : "-right-1"
                  )}
                >
                  <Gift className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                  {bought > 99 ? "99+" : bought}
                  <span className="sr-only"> gift{bought === 1 ? "" : "s"} bought for</span>
                </span>
              )}
            </span>
            <span className="w-full truncate text-center text-sm font-medium">
              {person.display_name}
            </span>
          </Link>
        );
      })}
      {people.length < MAX_FAVORITE_PEOPLE && (
        <Link href="/find-friends" className="flex flex-col items-center gap-2">
          <span className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-dashed bg-muted/50">
            <Plus className="h-8 w-8 text-muted-foreground" />
          </span>
          <span className="text-sm font-medium text-muted-foreground">Add People</span>
        </Link>
      )}
    </div>
  );
}
