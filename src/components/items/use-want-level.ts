import { useEffect, useRef, useState, useTransition } from "react";
import { setPriority } from "@/actions/items";

// Shows each tap right away, then saves once the tapping stops.
export function useWantLevel(itemId: string, registrySlug: string, saved: number) {
  const [tapped, setTapped] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; save: () => void } | null>(null);

  // Leaving the page shouldn't lose the last tap
  useEffect(() => {
    const flush = () => {
      if (!waiting.current) return;
      clearTimeout(waiting.current.timer);
      waiting.current.save();
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  function change(level: number) {
    setError(null);
    setTapped(level);
    if (waiting.current) clearTimeout(waiting.current.timer);
    const save = () => {
      waiting.current = null;
      startTransition(async () => {
        let message: string | null = null;
        try {
          const result = await setPriority(itemId, registrySlug, level);
          if (!result.success) message = result.error;
        } catch {
          message = "That didn't save. Check your signal and try again.";
        }
        startTransition(() => {
          // Back to the saved level, unless it was tapped again meanwhile
          setTapped((now) => (now === level ? null : now));
          setError(message);
        });
      });
    };
    waiting.current = { timer: setTimeout(save, 500), save };
  }

  return { level: tapped ?? saved, change, error };
}
