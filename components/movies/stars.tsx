"use client";

import { Star } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

/*
 * Notes façon Letterboxd : de ½ à 5 étoiles.
 * En base, la note reste sur 10 (1 = ½ étoile, 10 = 5 étoiles).
 */

function StarGlyph({ fill, className }: { fill: 0 | 0.5 | 1; className?: string }) {
  return (
    <span className={cn("relative inline-block", className)} aria-hidden="true">
      <Star className="size-full text-border-strong" strokeWidth={1.5} />
      {fill > 0 && (
        <span className="absolute inset-0" style={fill === 1 ? undefined : { clipPath: "inset(0 50% 0 0)" }}>
          <Star className="size-full fill-amber-400 text-amber-400" strokeWidth={1.5} />
        </span>
      )}
    </span>
  );
}

const fillFor = (value: number, index: number): 0 | 0.5 | 1 => {
  const stars = value / 2;
  if (stars >= index + 1) return 1;
  if (stars >= index + 0.5) return 0.5;
  return 0;
};

export const starsLabel = (value: number) => `${String(value / 2).replace(".", ",")} sur 5`;

/** Affichage compact (★★★½). */
export function Stars({ value, className, size = "sm" }: { value: number | null; className?: string; size?: "xs" | "sm" | "md" | "lg" }) {
  if (value === null || value === undefined) return null;
  const rounded = Math.round(value);
  const glyph = { xs: "size-3", sm: "size-3.5", md: "size-4", lg: "size-6" }[size];
  return (
    <span className={cn("inline-flex items-center gap-px", className)} role="img" aria-label={starsLabel(rounded)}>
      {Array.from({ length: 5 }, (_, i) => (
        <StarGlyph key={i} fill={fillFor(rounded, i)} className={glyph} />
      ))}
    </span>
  );
}

/** Saisie : cliquer sur la moitié gauche d'une étoile donne une demi-étoile. Re-cliquer efface. */
export function StarInput({ value, onChange, label = "Votre note" }: { value: number | null; onChange: (value: number | null) => void; label?: string }) {
  const [hover, setHover] = React.useState<number | null>(null);
  const shown = hover ?? value ?? 0;

  const keyDown = (event: React.KeyboardEvent) => {
    const current = value ?? 0;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      onChange(Math.min(10, current + 1));
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      onChange(current <= 1 ? null : current - 1);
    } else if (event.key === "Backspace" || event.key === "Delete") {
      onChange(null);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={value ?? 0}
        aria-valuetext={value ? starsLabel(value) : "Pas de note"}
        onKeyDown={keyDown}
        onMouseLeave={() => setHover(null)}
        className="flex rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className="relative size-8 cursor-pointer">
            <StarGlyph fill={fillFor(shown, i)} className="size-8 p-0.5" />
            {[1, 2].map((half) => {
              const v = i * 2 + half;
              return (
                <button
                  key={half}
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  className={cn("absolute inset-y-0 w-1/2", half === 1 ? "left-0" : "right-0")}
                  onMouseEnter={() => setHover(v)}
                  onClick={() => onChange(value === v ? null : v)}
                />
              );
            })}
          </span>
        ))}
      </div>
      <span className="tabular w-12 text-sm text-muted">{shown ? `${String(shown / 2).replace(".", ",")} ★` : "—"}</span>
    </div>
  );
}
