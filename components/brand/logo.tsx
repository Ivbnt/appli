import { APP_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { SWAN_BODY, SWAN_EYE, SWAN_INK, SWAN_PAPER, SWAN_WATER } from "./swan";

/** Cygne noir sur tuile ivoire : lisible en thème clair comme en thème sombre. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("size-7", className)}>
      <rect width="64" height="64" rx="15" fill={SWAN_PAPER} />
      <g transform="translate(5 3) scale(.56)">
        <path d={SWAN_BODY} fill={SWAN_INK} />
        <circle {...SWAN_EYE} fill={SWAN_PAPER} />
        <g fill="none" stroke={SWAN_INK} strokeLinecap="round">
          {SWAN_WATER.map(([d, width]) => (
            <path key={d} d={d} strokeWidth={width} />
          ))}
        </g>
      </g>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-[-0.02em]">{APP_NAME}</span>
    </span>
  );
}
