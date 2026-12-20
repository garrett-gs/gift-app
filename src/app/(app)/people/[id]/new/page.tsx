import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Gift } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getWhatsNew } from "@/lib/whats-new";
import { getBoughtNews } from "@/lib/bought-news";
import { NewItems } from "@/components/home/new-items";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/utils";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "What's New" };

type Props = {
  params: Promise<{ id: string }>;
};

export default async function PersonNewPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [[update], bought] = await Promise.all([
    getWhatsNew(supabase, user!.id, id),
    getBoughtNews(supabase, user!.id, id),
  ]);
  if (!update?.items.length) redirect(`/people/${id}`);

  const { person, items } = update;
  const firstName = person.display_name.split(" ")[0];

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Home
      </Link>
      <div className="mb-6 flex items-center gap-4">
        <Avatar className="h-16 w-16">
          {person.avatar_url && <AvatarImage src={person.avatar_url} alt="" />}
          <AvatarFallback className="text-xl">
            {person.display_name[0]?.toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h1 className="text-xl font-bold">What&apos;s new from {firstName}</h1>
          <p className="text-sm text-muted-foreground">Added in the last 30 days</p>
        </div>
      </div>
      {/* Home shows one bubble at a time, so the bought news waits here */}
      {(bought.get(id)?.newCount || 0) > 0 && (
        <Link
          href={`/people/${id}/bought`}
          className="mb-4 flex items-center gap-3 rounded-xl bg-green-700 p-3 text-sm font-semibold text-white hover:bg-green-800"
        >
          <Gift className="h-5 w-5 shrink-0" />
          {bought.get(id)!.newCount} new gift{bought.get(id)!.newCount === 1 ? "" : "s"} bought for{" "}
          {firstName}
        </Link>
      )}
      <NewItems key={id} personId={id} items={items} />
      <Link
        href={`/people/${id}`}
        className={cn(buttonVariants({ variant: "outline" }), "mt-6 w-full")}
      >
        See all of {firstName}&apos;s registries
      </Link>
    </div>
  );
}
