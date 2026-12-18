"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { setFavorite } from "@/actions/favorites";
import { cn } from "@/lib/utils";

interface FavoriteButtonProps {
  registryId: string;
  registryTitle: string;
  initialFavorite: boolean;
  className?: string;
}

export function FavoriteButton({
  registryId,
  registryTitle,
  initialFavorite,
  className,
}: FavoriteButtonProps) {
  const [favorite, setFavoriteState] = useState(initialFavorite);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const router = useRouter();

  async function toggle() {
    const next = !favorite;
    setFavoriteState(next);
    setFailed(false);
    setPending(true);
    try {
      const result = await setFavorite(registryId, next);
      if (!result.success) throw new Error(result.error);
      router.refresh();
    } catch {
      setFavoriteState(!next);
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1", className)}>
      {failed && (
        <span role="alert" className="text-xs text-destructive">
          Didn&apos;t save
        </span>
      )}
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={favorite}
        aria-label={`${favorite ? "Remove" : "Add"} ${registryTitle} ${favorite ? "from" : "to"} favorites`}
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
