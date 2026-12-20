import Link from "next/link";
import { Plus, Gift, Heart } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getPeople } from "@/lib/people";
import { getFavoriteIds, getFavoritePeopleIds } from "@/lib/favorites";
import { getWhatsNew } from "@/lib/whats-new";
import { getBoughtNews } from "@/lib/bought-news";
import { PeopleCircles } from "@/components/home/people-circles";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Home",
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // My registries for carousel
  const { data: registries } = await supabase
    .from("registries")
    .select("id, title, slug, cover_image_url")
    .eq("owner_id", user!.id)
    .order("created_at", { ascending: false });

  // Registries I've hearted, in the order I hearted them (newest first)
  const favoriteIds = await getFavoriteIds(supabase, user!.id);
  const { data: favoriteRows } = favoriteIds?.length
    ? await supabase
        .from("registries")
        .select("id, title, slug, cover_image_url, owner_id")
        .in("id", favoriteIds)
    : { data: [] };
  const favorites = (favoriteRows || []).sort(
    (a, b) => favoriteIds!.indexOf(a.id) - favoriteIds!.indexOf(b.id)
  );
  const favoriteOwners = new Map(
    (await getPeople(supabase, [...new Set(favorites.map((r) => r.owner_id))])).map(
      (p) => [p.id, p]
    )
  );

  const [updates, favoritePeopleIds, boughtNews] = await Promise.all([
    getWhatsNew(supabase, user!.id),
    getFavoritePeopleIds(supabase, user!.id),
    getBoughtNews(supabase, user!.id),
  ]);
  const boughtCounts = Object.fromEntries(
    [...boughtNews].map(([id, news]) => [id, news.newCount])
  );

  return (
    <div className="mx-auto max-w-3xl">
      {/* What's New */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold">What&apos;s New</h1>
          <Link
            href="/subscriptions"
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            See everyone
          </Link>
        </div>
        <PeopleCircles
          updates={updates}
          favoriteIds={favoritePeopleIds || []}
          boughtCounts={boughtCounts}
        />
        {favoritePeopleIds?.length === 0 && updates.length > 0 && (
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Tap the heart on someone&apos;s page to keep them here. You can pick six.
          </p>
        )}
      </div>

      {/* Registry Carousel */}
      <div className="mt-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">My Registries</h2>
          <Link
            href="/registries"
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            View all
          </Link>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-hide">
          {registries && registries.length > 0 ? (
            <>
              {registries.map((reg) => (
                <Link
                  key={reg.id}
                  href={`/registries/${reg.slug}`}
                  className="shrink-0"
                >
                  <div className="w-24 space-y-1.5">
                    {reg.cover_image_url ? (
                      <img
                        src={reg.cover_image_url}
                        alt={reg.title}
                        className="h-24 w-24 rounded-xl object-cover border shadow-sm"
                      />
                    ) : (
                      <div className="flex h-24 w-24 items-center justify-center rounded-xl border bg-muted shadow-sm">
                        <Gift className="h-8 w-8 text-muted-foreground" />
                      </div>
                    )}
                    <p className="text-[11px] font-medium text-center line-clamp-2 leading-tight">
                      {reg.title}
                    </p>
                  </div>
                </Link>
              ))}
              <Link href="/registries/new" className="shrink-0">
                <div className="w-24 space-y-1.5">
                  <div className="flex h-24 w-24 items-center justify-center rounded-xl border-2 border-dashed bg-muted/50">
                    <Plus className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <p className="text-[11px] font-medium text-center text-muted-foreground">
                    New Registry
                  </p>
                </div>
              </Link>
            </>
          ) : (
            <Link href="/registries/new" className="shrink-0">
              <div className="w-24 space-y-1.5">
                <div className="flex h-24 w-24 items-center justify-center rounded-xl border-2 border-dashed bg-muted/50">
                  <Plus className="h-8 w-8 text-muted-foreground" />
                </div>
                <p className="text-[11px] font-medium text-center text-muted-foreground">
                  Create First
                </p>
              </div>
            </Link>
          )}
        </div>
      </div>

      {/* Hearted registries */}
      {favoriteIds && (
        <div className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Favorite Registries</h2>
          {favorites.length > 0 ? (
            <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-hide">
              {favorites.map((reg) => {
                const owner = favoriteOwners.get(reg.owner_id);
                const image = reg.cover_image_url || owner?.avatar_url;
                return (
                  <Link
                    key={reg.id}
                    href={`/registries/${reg.slug}`}
                    className="w-28 shrink-0 space-y-1.5 text-center"
                  >
                    {image ? (
                      <img
                        src={image}
                        alt=""
                        className="h-28 w-28 rounded-xl border object-cover shadow-sm"
                      />
                    ) : (
                      <div className="flex h-28 w-28 items-center justify-center rounded-xl border bg-muted shadow-sm">
                        <Gift className="h-8 w-8 text-muted-foreground" />
                      </div>
                    )}
                    <p className="text-xs font-medium leading-tight line-clamp-2">
                      {reg.title}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {owner?.display_name || "Someone"}
                    </p>
                  </Link>
                );
              })}
            </div>
          ) : (
            <Link
              href="/subscriptions"
              className="flex items-center gap-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground hover:bg-muted/50"
            >
              <Heart className="h-5 w-5 shrink-0" />
              Open someone&apos;s registry and tap the heart to keep it here.
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
