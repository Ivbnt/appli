"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

type Props<L extends string, S extends string> = {
  q: string;
  list: L;
  genre: number | null;
  year: number | null;
  sort: S;
  mode: "search" | "discover" | "list";
  genres: { id: number; name: string }[];
  lists: { value: L; label: string }[];
  sorts: { value: S; label: string }[];
};

const ANY = "all";
const currentYear = new Date().getFullYear();
const YEARS = Array.from({ length: currentYear + 2 - 1900 }, (_, i) => String(currentYear + 1 - i));

export function ExploreFilters<L extends string, S extends string>({ q, list, genre, year, sort, mode, genres, lists, sorts }: Props<L, S>) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = React.useState(q);
  const [pending, startTransition] = React.useTransition();

  const go = (params: Record<string, string | number | null>) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value !== null && value !== "" && value !== ANY) next.set(key, String(value));
    const s = next.toString();
    startTransition(() => router.replace(`${pathname}${s ? `?${s}` : ""}`, { scroll: false }));
  };

  // Recherche au fil de la frappe (300 ms après la dernière touche).
  React.useEffect(() => {
    const term = query.trim();
    if (term === q) return;
    if (term.length === 1) return;
    const timer = window.setTimeout(() => go({ q: term }), 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `go` est recréée à chaque rendu
  }, [query, q]);

  const discover = (patch: { genre?: string; year?: string; sort?: string }) =>
    go({
      genre: patch.genre ?? (genre ? String(genre) : null),
      year: patch.year ?? (year ? String(year) : null),
      sort: patch.sort ?? sort,
    });

  return (
    <div className="mb-8 flex flex-col gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher parmi tous les films…"
          aria-label="Rechercher un film"
          className="h-11 pr-10 pl-10 text-[15px]"
          maxLength={120}
        />
        <span className="absolute top-1/2 right-3.5 -translate-y-1/2">
          {pending ? (
            <Spinner className="size-4" />
          ) : query ? (
            <button type="button" aria-label="Effacer la recherche" onClick={() => setQuery("")} className="text-subtle hover:text-foreground">
              <X className="size-4" />
            </button>
          ) : null}
        </span>
      </div>

      {mode !== "search" && (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {lists.map((item) => {
              const active = mode === "list" && item.value === list;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => go({ list: item.value === "trending" ? null : item.value })}
                  className={cn(
                    "h-8 shrink-0 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
                    active ? "border-foreground bg-foreground text-background" : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground",
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <div className="grid shrink-0 grid-cols-3 gap-2 lg:w-[480px] [&_button]:whitespace-nowrap">
            <Select
              value={genre ? String(genre) : ANY}
              onValueChange={(v) => discover({ genre: v })}
              options={[{ value: ANY, label: "Tous les genres" }, ...genres.map((g) => ({ value: String(g.id), label: g.name }))]}
            />
            <Select
              value={year ? String(year) : ANY}
              onValueChange={(v) => discover({ year: v })}
              options={[{ value: ANY, label: "Toutes années" }, ...YEARS.map((y) => ({ value: y, label: y }))]}
            />
            <Select value={mode === "discover" ? sort : ""} placeholder="Trier par…" onValueChange={(v) => discover({ sort: v })} options={sorts} />
          </div>
        </div>
      )}
    </div>
  );
}
