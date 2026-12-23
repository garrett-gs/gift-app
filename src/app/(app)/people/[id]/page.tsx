import Link from "next/link";
import { notFound } from "next/navigation";
import { Cake, Heart, ThumbsDown, ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getPeople } from "@/lib/people";
import { getFavoritePeopleIds } from "@/lib/favorites";
import { FavoriteButton } from "@/components/registry/favorite-button";
import { setFavoritePerson } from "@/actions/favorites";
import { getWhatsNew } from "@/lib/whats-new";
import { getBoughtNews } from "@/lib/bought-news";
import { PersonRegistries } from "@/components/registry/person-registries";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FollowAllButton } from "@/components/invitations/follow-all-button";
import { OCCASION_TYPES } from "@/lib/constants";
import type { Metadata } from "next";

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const [profile] = await getPeople(supabase, [id]);

  return { title: profile?.display_name || "Profile" };
}

function getUpcomingBirthday(birthday: string): string | null {
  const today = new Date();
  const bday = new Date(birthday + "T00:00:00");
  bday.setFullYear(today.getFullYear());
  if (bday < today) {
    bday.setFullYear(today.getFullYear() + 1);
  }
  const diffDays = Math.ceil(
    (bday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays === 0) return "Today!";
  if (diffDays === 1) return "Tomorrow!";
  if (diffDays <= 90) return `In ${diffDays} days`;
  return null;
}

export default async function PersonProfilePage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Get this person's profile
  const [profile] = await getPeople(supabase, [id]);

  if (!profile) {
    notFound();
  }

  // Get ALL of this person's registries
  const { data: allRegistries } = await supabase
    .from("registries")
    .select("id, title, slug, description, occasion, occasion_date, owner_id")
    .eq("owner_id", id)
    .order("created_at", { ascending: false });

  // Get which ones the current user is subscribed to
  const { data: mySubscriptions } = await supabase
    .from("subscriptions")
    .select("registry_id")
    .eq("subscriber_id", user!.id);

  const favoritePeopleIds =
    user!.id === id ? null : await getFavoritePeopleIds(supabase, user!.id);

  const subscribedIds = new Set(
    (mySubscriptions || []).map((s) => s.registry_id)
  );

  // Bought news never covers the user's own registries
  const [[update], boughtNews] = await Promise.all([
    getWhatsNew(supabase, user!.id, id),
    getBoughtNews(supabase, user!.id, id),
  ]);
  const newItems = (update?.items || []).filter((i) => i.isNew);
  const boughtEvents = boughtNews.get(id)?.events || [];
  const newBought = boughtEvents.filter((e) => e.isNew);

  const theirRegistries = (allRegistries || []).map((r) => ({
    id: r.id,
    title: r.title,
    slug: r.slug,
    description: r.description,
    occasion: OCCASION_TYPES.find((o) => o.value === r.occasion)?.label || null,
    date: r.occasion_date ? new Date(r.occasion_date).toLocaleDateString() : null,
    isFollowing: subscribedIds.has(r.id),
    newCount: newItems.filter((i) => i.registry.id === r.id).length,
    boughtCount: newBought.filter((e) => e.registry.id === r.id).length,
  }));

  const isFollowingAny = theirRegistries.some((r) => r.isFollowing);
  const allFollowed = theirRegistries.length > 0 && theirRegistries.every((r) => r.isFollowing);

  const initials = (profile.display_name || "")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const birthdayDisplay = profile.birthday
    ? new Date(profile.birthday + "T00:00:00").toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
      })
    : null;

  const upcomingBday = profile.birthday
    ? getUpcomingBirthday(profile.birthday)
    : null;

  const firstName = profile.display_name.split(" ")[0];
  const hasAbout = profile.bio || birthdayDisplay || profile.interests || profile.dislikes;

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Home
      </Link>

      <div className="flex items-center gap-4">
        <Avatar className="h-20 w-20 border-2 shadow-sm">
          {profile.avatar_url && <AvatarImage src={profile.avatar_url} alt="" />}
          <AvatarFallback className="text-2xl">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold leading-tight">{profile.display_name}</h1>
          {upcomingBday && (
            <Badge className="mt-1 bg-pink-100 text-pink-700 hover:bg-pink-100">
              <Cake className="h-3 w-3" />
              {upcomingBday}
            </Badge>
          )}
        </div>
        {favoritePeopleIds && isFollowingAny && (
          <FavoriteButton
            label={profile.display_name}
            save={setFavoritePerson.bind(null, id)}
            initialFavorite={favoritePeopleIds.includes(id)}
          />
        )}
      </div>

      {/* Registries come first: they're why people open this page */}
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{firstName}&apos;s Registries</h2>
          {!allFollowed && (
            <FollowAllButton
              registryIds={theirRegistries.filter((r) => !r.isFollowing).map((r) => r.id)}
              alreadyFollowingAll={allFollowed}
            />
          )}
        </div>
        {theirRegistries.length > 0 ? (
          <PersonRegistries
            key={id}
            personId={id}
            registries={theirRegistries}
            newestItem={Math.max(0, ...newItems.map((i) => Date.parse(i.created_at)))}
            newestBought={Math.max(0, ...newBought.map((e) => Date.parse(e.at)))}
          />
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No registries shared with you yet.
          </p>
        )}
        {(!!update?.items.length || boughtEvents.length > 0) && (
          <p className="mt-2 flex flex-wrap gap-x-5 text-sm text-muted-foreground">
            {!!update?.items.length && (
              <Link href={`/people/${id}/new`} className="py-2 underline underline-offset-4">
                Recently added
              </Link>
            )}
            {boughtEvents.length > 0 && (
              <Link href={`/people/${id}/bought`} className="py-2 underline underline-offset-4">
                Who bought what
              </Link>
            )}
          </p>
        )}
      </section>

      {hasAbout && (
        <Card className="mt-6">
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <h2 className="text-base font-semibold text-foreground">About {firstName}</h2>
            {profile.bio && <p>{profile.bio}</p>}
            {birthdayDisplay && (
              <p className="flex items-center gap-1.5">
                <Cake className="h-4 w-4 shrink-0" />
                Birthday: {birthdayDisplay}
              </p>
            )}
            {profile.interests && (
              <p className="flex gap-1.5">
                <Heart className="mt-0.5 h-4 w-4 shrink-0 text-pink-500" />
                <span>
                  <span className="font-medium text-foreground">Loves:</span> {profile.interests}
                </span>
              </p>
            )}
            {profile.dislikes && (
              <p className="flex gap-1.5">
                <ThumbsDown className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <span className="font-medium text-foreground">Dislikes:</span> {profile.dislikes}
                </span>
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
