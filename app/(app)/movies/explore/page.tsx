import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CatalogGrid } from "@/components/movies/catalog-grid";
import { ExploreFilters } from "@/components/movies/explore-filters";
import { TmdbAttribution, TmdbMissing } from "@/components/movies/tmdb-missing";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { requireWorkspace } from "@/server/auth/guards";
import { integrations } from "@/server/env";
import {
  browseCatalog,
  CATALOG_LISTS,
  CATALOG_SORTS,
  type CatalogList,
  type CatalogPage,
  type CatalogSort,
  discoverCatalog,
  getGenres,
  searchCatalog,
} from "@/server/integrations/movies";
import { statusByTmdb } from "@/server/services/movie-journal";

export const metadata: Metadata = { title: "Explorer les films" };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function ExplorePage({ searchParams }: PageProps<"/movies/explore">) {
  const ctx = await requireWorkspace();
  if (!integrations.movies()) return <TmdbMissing />;

  const params = await searchParams;
  const q = one(params.q).trim().slice(0, 120);
  const list: CatalogList = Object.hasOwn(CATALOG_LISTS, one(params.list)) ? (one(params.list) as CatalogList) : "trending";
  const genre = /^\d{1,6}$/.test(one(params.genre)) ? Number(one(params.genre)) : undefined;
  const yearParam = Number(one(params.year));
  const year = Number.isInteger(yearParam) && yearParam >= 1870 && yearParam <= 2100 ? yearParam : undefined;
  const sort: CatalogSort = Object.hasOwn(CATALOG_SORTS, one(params.sort)) ? (one(params.sort) as CatalogSort) : "popularity.desc";
  const page = Math.min(Math.max(1, Number.parseInt(one(params.page), 10) || 1), 500);
  const discovering = !q && (genre !== undefined || year !== undefined || one(params.sort) !== "");

  let data: CatalogPage | null = null;
  let failed = false;
  const [genres, statuses] = await Promise.all([getGenres().catch(() => []), statusByTmdb(ctx.workspace.id)]);
  try {
    data = q ? await searchCatalog(q, page) : discovering ? await discoverCatalog({ genre, year, sort }, page) : await browseCatalog(list, page);
  } catch (error) {
    console.error("[movies:explore]", error);
    failed = true;
  }

  const pageHref = (target: number) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({ q, list: discovering || q ? "" : list, genre: genre ?? "", year: year ?? "", sort: discovering ? sort : "" })) {
      if (value !== "" && !(key === "list" && value === "trending")) next.set(key, String(value));
    }
    if (target > 1) next.set("page", String(target));
    const s = next.toString();
    return `/movies/explore${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <ExploreFilters
        q={q}
        list={list}
        genre={genre ?? null}
        year={year ?? null}
        sort={sort}
        mode={q ? "search" : discovering ? "discover" : "list"}
        genres={genres}
        lists={Object.entries(CATALOG_LISTS).map(([value, l]) => ({ value: value as CatalogList, label: l.label }))}
        sorts={Object.entries(CATALOG_SORTS).map(([value, label]) => ({ value: value as CatalogSort, label }))}
      />

      {failed ? (
        <EmptyState icon={SearchX} title="Le catalogue ne répond pas" description="Le catalogue ne répond pas pour le moment. Réessayez dans un instant." />
      ) : !data || data.results.length === 0 ? (
        <EmptyState icon={SearchX} title="Aucun film trouvé" description={q ? `Rien pour « ${q} ». Essayez un autre titre ou le titre original.` : "Essayez d'autres filtres."} />
      ) : (
        <>
          {q && <p className="mb-5 text-sm text-muted">{data.totalResults.toLocaleString("fr-FR")} résultat{data.totalResults > 1 ? "s" : ""} pour « {q} »</p>}
          <CatalogGrid movies={data.results} statuses={statuses} />
          {data.totalPages > 1 && (
            <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-3">
              <Link
                href={pageHref(page - 1)}
                aria-disabled={page <= 1}
                className={cn(buttonVariants({ variant: "secondary", size: "md" }), page <= 1 && "pointer-events-none opacity-50")}
              >
                <ChevronLeft /> Précédent
              </Link>
              <span className="tabular text-sm text-muted">
                Page {page} / {data.totalPages}
              </span>
              <Link
                href={pageHref(page + 1)}
                aria-disabled={page >= data.totalPages}
                className={cn(buttonVariants({ variant: "secondary", size: "md" }), page >= data.totalPages && "pointer-events-none opacity-50")}
              >
                Suivant <ChevronRight />
              </Link>
            </nav>
          )}
        </>
      )}
      <TmdbAttribution />
    </>
  );
}
