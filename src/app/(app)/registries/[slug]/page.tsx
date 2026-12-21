import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, Calendar, Gift, Heart } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getPeople } from "@/lib/people";
import { requestsEnabled } from "@/lib/requests";
import { countsTowardProgress, isFullyBought } from "@/lib/purchase-status";
import { getFavoriteIds } from "@/lib/favorites";
import { FavoriteButton } from "@/components/registry/favorite-button";
import { setFavorite } from "@/actions/favorites";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { AddItemDialog } from "@/components/items/add-item-dialog";
import { ItemGrid } from "@/components/items/item-grid";
import { QuickShareButton } from "@/components/invitations/quick-share-button";
import { SubscribeButton } from "@/components/invitations/subscribe-button";
import { OCCASION_TYPES } from "@/lib/constants";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/utils";
import type { Metadata } from "next";
import type { Purchase, Person, RegistryItem } from "@/lib/types";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: registry } = await supabase
    .from("registries")
    .select("title")
    .eq("slug", slug)
    .single();

  return { title: registry?.title || "Registry" };
}

export default async function RegistryDetailPage({ params }: Props) {
  const { slug } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: registry } = await supabase
    .from("registries")
    .select("*")
    .eq("slug", slug)
    .single();

  if (!registry) {
    notFound();
  }

  const isOwner = registry.owner_id === user?.id;

  // Check if current user is a subscriber
  let isSubscriber = false;
  if (user && !isOwner) {
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("id")
      .eq("registry_id", registry.id)
      .eq("subscriber_id", user.id)
      .single();
    isSubscriber = !!sub;

    // Opening someone's list follows it, so everyone looking at a list sees
    // what's already bought and nobody doubles up on a gift
    if (!isSubscriber) {
      const { data: followed } = await supabase.rpc("follow_registry", {
        p_registry_id: registry.id,
      });
      isSubscriber = !!(followed as { success?: boolean } | null)?.success;
    }
  }

  const favoriteIds =
    user && !isOwner ? await getFavoriteIds(supabase, user.id) : null;

  const { data: items } = await supabase
    .from("registry_items")
    .select("*")
    .eq("registry_id", registry.id)
    .eq("is_archived", false)
    .order("sort_order", { ascending: true });

  // LAYER 2 OF SURPRISE PRESERVATION:
  // Only fetch purchases if the viewer is NOT the owner.
  // The database RLS (Layer 1) would block it anyway, but we don't even query.
  let purchases: Purchase[] = [];
  let purchaserProfiles: Person[] = [];

  if (!isOwner && isSubscriber && items && items.length > 0) {
    const itemIds = items.map((i) => i.id);

    const { data: purchaseData } = await supabase
      .from("purchases")
      .select("*")
      .in("item_id", itemIds);

    purchases = purchaseData || [];

    // Get purchaser profiles for display
    if (purchases.length > 0) {
      const purchaserIds = [...new Set(purchases.map((p) => p.purchaser_id))];
      purchaserProfiles = await getPeople(supabase, purchaserIds);
    }
  }

  // Get owner profile for display to non-owners
  let ownerName = "";
  if (!isOwner) {
    const [ownerProfile] = await getPeople(supabase, [registry.owner_id]);
    ownerName = ownerProfile?.display_name || "Someone";
  }

  const allowRequests = isOwner && (await requestsEnabled(supabase));
  const isRequest = (i: RegistryItem) => i.kind === "idea" || i.kind === "gift_card";
  const wanted = [...(items || [])];
  // The owner's own list stays put while they change how much they want things
  if (!isOwner) wanted.sort((a, b) => b.priority - a.priority);
  // Family sees what's already bought at the bottom, so what's left is on top
  const seesPurchases = !isOwner && isSubscriber;
  const done = (i: RegistryItem) => seesPurchases && isFullyBought(i, purchases);
  const open = wanted.filter((i) => !done(i));
  const takenCareOf = wanted.filter(done);
  const sections = [
    { title: "Requests", items: open.filter(isRequest), heading: false },
    { title: "Items", items: open.filter((i) => !isRequest(i)), heading: false },
    { title: `Already taken care of (${takenCareOf.length})`, items: takenCareOf, heading: true },
  ].filter((section) => section.items.length > 0);
  const openSections = sections.filter((section) => !section.heading).length;
  const progressTotal = seesPurchases ? wanted.filter(countsTowardProgress).length : 0;
  const progressDone = takenCareOf.filter(countsTowardProgress).length;

  const occasionLabel = OCCASION_TYPES.find(
    (o) => o.value === registry.occasion
  )?.label;

  return (
    <div>
      {/* Back to person's profile for non-owners */}
      {!isOwner && (
        <Link
          href={`/people/${registry.owner_id}`}
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {ownerName}&apos;s Profile
        </Link>
      )}

      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">{registry.title}</h1>
          {registry.is_public && (
            <Badge variant="secondary">Public</Badge>
          )}
          {favoriteIds && (
            <FavoriteButton
              label={registry.title}
              save={setFavorite.bind(null, registry.id)}
              initialFavorite={favoriteIds.includes(registry.id)}
              className="ml-auto"
            />
          )}
        </div>
        {!isOwner && (
          <p className="mt-1 text-sm font-medium text-muted-foreground">
            by {ownerName}
          </p>
        )}
        {registry.description && (
          <p className="mt-1 text-muted-foreground">
            {registry.description}
          </p>
        )}
        <div className="mt-2 flex items-center gap-4 text-sm text-muted-foreground">
          {occasionLabel && (
            <span className="flex items-center gap-1">
              <Gift className="h-4 w-4" />
              {occasionLabel}
            </span>
          )}
          {registry.occasion_date && (
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              {new Date(registry.occasion_date).toLocaleDateString()}
            </span>
          )}
        </div>

        {isOwner && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <AddItemDialog registryId={registry.id} allowRequests={allowRequests} />
            <QuickShareButton registryId={registry.id} registryTitle={registry.title} />
            <Link
              href={`/registries/${slug}/edit`}
              className={cn(buttonVariants({ variant: "outline" }), "gap-2")}
            >
              <Pencil className="h-4 w-4" />
              Edit
            </Link>
            <Link
              href={`/registries/${slug}/thank-yous`}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <Heart className="h-3 w-3" />
              Thank Yous
            </Link>
          </div>
        )}

        {/* Non-owner, not yet subscribed — show follow button */}
        {!isOwner && !isSubscriber && user && (
          <div className="mt-4 rounded-lg border border-dashed p-4">
            <p className="mb-3 text-sm text-muted-foreground">
              Follow this registry to mark items as purchased and coordinate gifts with others.
            </p>
            <SubscribeButton registryId={registry.id} />
          </div>
        )}

        {/* Subscriber confirmation */}
        {!isOwner && isSubscriber && (
          <p className="mt-3 text-xs text-green-600 font-medium">
            You&apos;re following this registry — tap &ldquo;I bought this&rdquo; or &ldquo;Planning to buy&rdquo; so nobody doubles up
          </p>
        )}

        {/* How much is left to buy. Family only: the owner never sees it */}
        {progressTotal > 0 && (
          <div className="mt-4 space-y-2 rounded-xl border bg-card p-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-semibold">
                {progressDone} of {progressTotal} gift{progressTotal === 1 ? "" : "s"} bought
              </p>
              <p className="text-sm text-muted-foreground">
                {progressDone === progressTotal ? "All done!" : `${progressTotal - progressDone} left`}
              </p>
            </div>
            <div
              className="h-2.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label="Gifts bought"
              aria-valuemin={0}
              aria-valuemax={progressTotal}
              aria-valuenow={progressDone}
            >
              <div
                className="h-full rounded-full bg-green-700"
                style={{ width: `${(progressDone / progressTotal) * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Floating add button — adds straight to this registry */}
      {isOwner && <AddItemDialog registryId={registry.id} allowRequests={allowRequests} floating />}

      {/* Items */}
      <div className="mt-8">
        {items && items.length > 0 ? (
          <div className="space-y-8">
            {sections.map((section) => (
              <section key={section.title}>
                {(section.heading || openSections > 1 || section.title === "Requests") && (
                  <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
                    {section.heading && <Gift className="h-5 w-5 text-green-700" />}
                    {section.title}
                  </h2>
                )}
                {!isOwner && !section.heading && section.items.length > 1 && (
                  <p className="mb-3 text-sm text-muted-foreground">Most wanted first</p>
                )}
                <ItemGrid
                  items={section.items}
                  registrySlug={slug}
                  isOwner={isOwner}
                  isSubscriber={isSubscriber}
                  currentUserId={user?.id}
                  purchases={purchases}
                  purchaserProfiles={purchaserProfiles}
                />
              </section>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Gift className="h-12 w-12" />}
            title="No items yet"
            description={
              isOwner
                ? "Add items to your registry so others know what you'd like."
                : "This registry doesn't have any items yet."
            }
            action={
              isOwner ? <AddItemDialog registryId={registry.id} allowRequests={allowRequests} /> : undefined
            }
          />
        )}
      </div>
    </div>
  );
}
