import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getBoughtNews } from "@/lib/bought-news";
import { getPeople } from "@/lib/people";
import { BoughtList } from "@/components/home/bought-list";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/utils";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Gifts bought" };

type Props = {
  params: Promise<{ id: string }>;
};

// Who in the family bought or plans to buy what for this person
export default async function PersonBoughtPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Nobody sees what they're getting
  if (id === user!.id) redirect("/dashboard");

  const news = (await getBoughtNews(supabase, user!.id, id)).get(id);
  if (!news?.events.length) redirect(`/people/${id}`);

  const [person] = await getPeople(supabase, [id]);
  const fullName = person?.display_name || "Someone";
  const firstName = fullName.split(" ")[0];
  const registries = [...new Map(news.events.map((e) => [e.registry.slug, e.registry])).values()];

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
          {person?.avatar_url && <AvatarImage src={person.avatar_url} alt="" />}
          <AvatarFallback className="text-xl">{fullName[0]?.toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h1 className="text-xl font-bold">Gifts for {firstName}</h1>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <EyeOff className="h-3.5 w-3.5" />
            {firstName} can&apos;t see this page
          </p>
        </div>
      </div>
      <BoughtList key={id} personId={id} events={news.events} />
      <Link
        href={registries.length === 1 ? `/registries/${registries[0].slug}` : `/people/${id}`}
        className={cn(buttonVariants(), "mt-6 w-full")}
      >
        See what&apos;s still needed
      </Link>
    </div>
  );
}
