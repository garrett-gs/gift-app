"use client";

import { Gift, Lightbulb, CreditCard } from "lucide-react";
import { cn } from "@/lib/utils";

export type ItemKind = "item" | "idea" | "gift_card";

const KINDS = [
  { value: "item", label: "Specific item", icon: Gift },
  { value: "idea", label: "General idea", icon: Lightbulb },
  { value: "gift_card", label: "Gift card", icon: CreditCard },
] as const;

export function KindPicker({
  value,
  onChange,
}: {
  value: ItemKind;
  onChange: (kind: ItemKind) => void;
}) {
  return (
    <div role="group" aria-label="What are you adding?" className="grid grid-cols-3 gap-2">
      {KINDS.map(({ value: kind, label, icon: Icon }) => (
        <button
          key={kind}
          type="button"
          aria-pressed={value === kind}
          onClick={() => onChange(kind)}
          className={cn(
            "flex flex-col items-center gap-1.5 rounded-lg border px-2 py-3 text-xs font-medium transition-colors",
            value === kind
              ? "border-primary bg-primary text-primary-foreground"
              : "hover:bg-muted"
          )}
        >
          <Icon className="h-5 w-5" />
          {label}
        </button>
      ))}
    </div>
  );
}
