"use client";

import { PRIORITY_COLORS, PRIORITY_LABELS } from "@/lib/constants";

const LEVELS = [1, 2, 3, 4, 5];

// How much an item is wanted. With onChange, each tap goes up a level and
// the one after "Must Have" starts over; without it, it's only for reading.
export function WantMeter({
  level,
  onChange,
}: {
  level: number;
  onChange?: (level: number) => void;
}) {
  const label = PRIORITY_LABELS[level] ?? PRIORITY_LABELS[3];
  const content = (
    <>
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-base font-bold">{label}</span>
        {onChange && (
          <span className="text-xs text-muted-foreground">
            {level >= 5 ? "Tap to start over" : "Tap to want it more"}
          </span>
        )}
      </span>
      <span className="flex gap-1" aria-hidden="true">
        {LEVELS.map((n) => (
          <span
            key={n}
            className={`h-4 flex-1 rounded transition-colors motion-reduce:transition-none ${
              n <= level ? PRIORITY_COLORS[level] : "bg-muted"
            }`}
          />
        ))}
      </span>
    </>
  );

  if (!onChange) {
    return (
      <div className="flex flex-col gap-2" data-want={level}>
        {content}
      </div>
    );
  }
  return (
    <button
      type="button"
      data-want={level}
      aria-label={`${label}, level ${level} of 5. Tap to change how much you want it.`}
      onClick={() => onChange(level >= 5 ? 1 : level + 1)}
      className="flex w-full touch-manipulation select-none flex-col gap-2 rounded-xl border bg-card px-3.5 py-3 text-left transition-transform active:scale-[0.98] motion-reduce:transition-none"
    >
      {content}
    </button>
  );
}
