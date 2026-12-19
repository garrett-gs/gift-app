"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/types/database";

type Result = Database["public"]["Functions"]["search_people"]["Returns"][number];

const CONNECTION_LABELS: Record<string, string> = {
  you_follow: "You follow their lists",
  follows_you: "Follows your lists",
  shared: "Follows the same lists as you",
};

function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

// Search GIFT members by name. Shows only name, photo, last 4 phone digits,
// their public list titles and how you're connected (see migration 00013).
export function NameSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) return;
    const id = ++latest.current;
    const t = setTimeout(async () => {
      setLoading(true);
      setError(null);
      const supabase = createClient();
      const { data, error } = await supabase.rpc("search_people", { p_query: q });
      if (id !== latest.current) return; // a newer search is running
      setLoading(false);
      if (error) {
        setError("Name search isn't available yet. Try again in a bit.");
        setResults(null);
      } else {
        setResults(data || []);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const showResults = query.trim().length >= 3;

  return (
    <div className="space-y-2">
      <Label htmlFor="name-search">Search by name</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="name-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. Misty Schmidt"
          className="pl-9"
          autoComplete="off"
        />
        {loading && showResults && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>
      {query.trim().length > 0 && query.trim().length < 3 && (
        <p className="text-xs text-muted-foreground">Type at least 3 letters.</p>
      )}
      {error && showResults && <p className="text-sm text-destructive">{error}</p>}

      {showResults && results && (
        results.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No one on GIFT by that name yet. Try their phone number or email below, or invite them.
          </p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {results.map((r) => {
              const details = [
                r.phone_last4 ? `Phone ending in ${r.phone_last4}` : null,
                r.list_titles,
              ].filter(Boolean);
              return (
                <li key={r.id}>
                  <Link
                    href={`/people/${r.id}`}
                    className="flex items-center gap-3 px-3 py-3 hover:bg-muted/50 active:bg-muted"
                  >
                    <Avatar className="h-11 w-11 shrink-0">
                      {r.avatar_url && <AvatarImage src={r.avatar_url} alt={r.display_name} />}
                      <AvatarFallback>{initials(r.display_name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{r.display_name}</p>
                      {details.length > 0 && (
                        <p className="truncate text-xs text-muted-foreground">
                          {details.join(" · ")}
                        </p>
                      )}
                      {r.connection && (
                        <p className="text-xs font-medium text-green-600">
                          {CONNECTION_LABELS[r.connection]}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )
      )}
    </div>
  );
}
