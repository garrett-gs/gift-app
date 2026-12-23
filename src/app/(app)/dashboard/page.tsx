import Link from "next/link";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getFavoritePeopleIds } from "@/lib/favorites";
import { getWhatsNew } from "@/lib/whats-new";
import { getBoughtNews } from "@/lib/bought-news";
import { PeopleCircles } from "@/components/home/people-circles";
import { RegistryCard } from "@/components/registry/registry-card";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Home",
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: registries } = await supabase
    .from("registries")
    .select("*")
    .eq("owner_id", user!.id)
    .order("created_at", { ascending: false });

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
      {/* People I follow, favorites first */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold">My People</h1>
          <Link
            href="/subscriptions"
            className="-my-2 py-2 text-sm text-muted-foreground hover:text-foreground"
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
            Tap the heart on someone&apos;s page to keep them at the top.
          </p>
        )}
      </section>

      {/* My registries */}
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">My Registries</h2>
          <Link
            href="/registries"
            className="-my-2 py-2 text-sm text-muted-foreground hover:text-foreground"
          >
            View all
          </Link>
        </div>
        <div className="grid gap-3">
          {(registries || []).map((reg) => (
            <RegistryCard key={reg.id} registry={reg} />
          ))}
          <Link
            href="/registries/new"
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 border-dashed text-sm font-medium text-muted-foreground hover:bg-muted/50"
          >
            <Plus className="h-5 w-5" />
            {registries?.length ? "New registry" : "Create your first registry"}
          </Link>
        </div>
      </section>
    </div>
  );
}
