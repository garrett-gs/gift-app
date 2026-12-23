import Link from "next/link";
import { Gift, Plus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { PersonUpdates } from "@/lib/whats-new";

// Everyone the user follows, like pinned chats: favorites big, in the order
// they were hearted, then everyone else in a row, those with news first.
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
  const hasNews = (u: PersonUpdates) => u.newCount > 0 || (boughtCounts[u.person.id] || 0) > 0;
  const favorites = favoriteIds.flatMap((id) => updates.find((u) => u.person.id === id) ?? []);
  const others = updates
    .filter((u) => !favoriteIds.includes(u.person.id))
    .sort(
      (a, b) =>
        Number(hasNews(b)) - Number(hasNews(a)) ||
        (b.items[0]?.created_at || "").localeCompare(a.items[0]?.created_at || "") ||
        a.person.display_name.localeCompare(b.person.display_name)
    );
  const circle = (u: PersonUpdates, small = false) => (
    <PersonCircle
      key={u.person.id}
      update={u}
      bought={boughtCounts[u.person.id] || 0}
      small={small}
    />
  );

  // Nobody hearted yet: everyone gets a big circle
  if (favorites.length === 0) {
    return (
      <div className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-6">
        {others.map((u) => circle(u))}
        <AddPeople />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-6">
        {favorites.map((u) => circle(u))}
      </div>
      {/* Padding leaves room for the bubbles, which scrolling would cut off */}
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 pt-2 scrollbar-hide">
        {others.map((u) => circle(u, true))}
        <AddPeople small />
      </div>
    </div>
  );
}

function PersonCircle({
  update: { person, newCount },
  bought,
  small,
}: {
  update: PersonUpdates;
  bought: number;
  small: boolean;
}) {
  const initials = person.display_name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const bubble = cn(
    "absolute -top-1 flex items-center justify-center gap-0.5 rounded-full border-2 border-background font-bold text-white",
    small ? "h-6 min-w-6 px-1 text-xs" : "h-8 min-w-8 px-1.5 text-sm"
  );
  return (
    <Link
      href={`/people/${person.id}`}
      aria-label={[
        person.display_name,
        newCount > 0 && `${newCount} new`,
        bought > 0 && `${bought} gift${bought === 1 ? "" : "s"} bought`,
      ]
        .filter(Boolean)
        .join(", ")}
      className={cn("flex min-w-0 flex-col items-center gap-2", small && "w-18 shrink-0")}
    >
      <span className="relative">
        <Avatar
          className={cn(
            small ? "h-16 w-16" : "h-24 w-24",
            (newCount > 0 || bought > 0) && "ring-[3px] ring-offset-2 ring-offset-background",
            newCount > 0 ? "ring-pink-600" : bought > 0 && "ring-green-700"
          )}
        >
          {person.avatar_url && <AvatarImage src={person.avatar_url} alt="" />}
          <AvatarFallback className={small ? "text-lg" : "text-2xl"}>{initials}</AvatarFallback>
        </Avatar>
        {newCount > 0 && (
          <span className={cn(bubble, "-right-1 bg-pink-600")}>
            {newCount > 99 ? "99+" : newCount}
          </span>
        )}
        {bought > 0 && (
          <span className={cn(bubble, "bg-green-700", newCount > 0 ? "-left-1" : "-right-1")}>
            <Gift className={small ? "h-3 w-3" : "h-3.5 w-3.5"} strokeWidth={2.5} aria-hidden="true" />
            {bought > 99 ? "99+" : bought}
          </span>
        )}
      </span>
      <span className={cn("w-full truncate text-center font-medium", small ? "text-xs" : "text-sm")}>
        {small ? person.display_name.split(" ")[0] : person.display_name}
      </span>
    </Link>
  );
}

function AddPeople({ small = false }: { small?: boolean }) {
  return (
    <Link
      href="/find-friends"
      className={cn("flex flex-col items-center gap-2", small && "w-18 shrink-0")}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-full border-2 border-dashed bg-muted/50",
          small ? "h-16 w-16" : "h-24 w-24"
        )}
      >
        <Plus className={cn("text-muted-foreground", small ? "h-6 w-6" : "h-8 w-8")} />
      </span>
      <span className={cn("font-medium text-muted-foreground", small ? "text-xs" : "text-sm")}>
        {small ? "Add" : "Add People"}
      </span>
    </Link>
  );
}
