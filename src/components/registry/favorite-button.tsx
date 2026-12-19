"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/types";

interface FavoriteButtonProps {
  label: string;
  save: (favorite: boolean) => Promise<ActionResult>;
  initialFavorite: boolean;
  className?: string;
}

export function FavoriteButton({
  label,
  save,
  initialFavorite,
  className,
}: FavoriteButtonProps) {
  const [favorite, setFavoriteState] = useState(initialFavorite);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const router = useRouter();

  async function toggle() {
    const next = !favorite;
    setFavoriteState(next);
    setFailed(null);
    setPending(true);
    try {
      const result = await save(next);
      if (result.success) {
        router.refresh();
      } else {
        setFavoriteState(!next);
        setFailed(result.error);
      }
    } catch {
      setFavoriteState(!next);
      setFailed("Didn't save");
    } finally {
      setPending(false);
    }
  }

  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1", className)}>
      {failed && (
        <span role="alert" className="text-xs text-destructive">
          {failed}
        </span>
      )}
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={favorite}
        aria-label={`${favorite ? "Remove" : "Add"} ${label} ${favorite ? "from" : "to"} favorites`}
        className="flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-muted"
      >
        <Heart
          className={cn(
            "h-6 w-6",
            favorite ? "fill-pink-500 text-pink-500" : "text-muted-foreground"
          )}
        />
      </button>
    </span>
  );
}
