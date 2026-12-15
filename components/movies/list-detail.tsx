"use client";

import { ListVideo, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { MovieStatus } from "@/lib/domain";
import { addToListAction, deleteMovieListAction, removeFromListAction } from "@/server/actions/movies";
import type { MovieList } from "@/server/services/movie-journal";
import { ListEditor } from "./list-editor";
import { MoviePoster } from "./movie-poster";

type Result = { externalId: string; title: string; year: number | null; posterUrl: string | null };

/** Recherche TMDB pour ajouter un film à la liste. */
function AddToList({ listId, existing, onAdded }: { listId: string; existing: Set<string>; onAdded: () => void }) {
  const [query, setQuery] = React.useState("");
  const [state, setState] = React.useState<{ term: string; results: Result[]; error: string | null } | null>(null);
  const [adding, setAdding] = React.useState<string | null>(null);
  const term = query.trim();
  const current = term.length >= 2 && state?.term === term ? state : null;
  const searching = term.length >= 2 && !current;

  React.useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/movies/search?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        const data = (await res.json()) as { results?: Result[]; error?: string };
        setState({ term, results: data.results ?? [], error: res.ok ? null : (data.error ?? "Recherche indisponible.") });
      } catch {
        if (!controller.signal.aborted) setState({ term, results: [], error: "Recherche indisponible." });
      }
    }, 300);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [term]);

  const add = async (movie: Result) => {
    setAdding(movie.externalId);
    const result = await addToListAction({ listId, tmdbId: movie.externalId });
    setAdding(null);
    if (!result.ok) return void toast.error(result.error);
    toast.success(`« ${movie.title} » ajouté`);
    onAdded();
  };

  return (
    <div className="mb-8">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ajouter un film à la liste…"
          aria-label="Rechercher un film à ajouter"
          className="h-11 pr-10 pl-10"
          maxLength={120}
        />
        <span className="absolute top-1/2 right-3.5 -translate-y-1/2">
          {searching ? (
            <Spinner className="size-4" />
          ) : query ? (
            <button type="button" aria-label="Effacer" onClick={() => setQuery("")} className="text-subtle hover:text-foreground">
              <X className="size-4" />
            </button>
          ) : null}
        </span>
      </div>
      {current?.error && <p className="mt-2 text-sm text-danger">{current.error}</p>}
      {current && current.results.length > 0 && (
        <ul className="mt-2 max-h-80 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-surface">
          {current.results.map((movie) => {
            const inList = existing.has(movie.externalId);
            return (
              <li key={movie.externalId} className="flex items-center gap-3 px-3 py-2">
                <MoviePoster url={movie.posterUrl} title={movie.title} className="w-9 rounded-md" />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {movie.title} <span className="text-muted">{movie.year}</span>
                </span>
                <Button size="sm" variant={inList ? "ghost" : "secondary"} disabled={inList} loading={adding === movie.externalId} onClick={() => add(movie)}>
                  {inList ? "Déjà dedans" : <><Plus /> Ajouter</>}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ListDetail({ list, statuses, apiAvailable }: { list: MovieList; statuses: Record<string, MovieStatus>; apiAvailable: boolean }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [editing, setEditing] = React.useState(false);
  const existing = React.useMemo(() => new Set(list.items.map((i) => i.tmdbId)), [list.items]);
  const watched = list.items.filter((i) => statuses[i.tmdbId] === "watched").length;

  const remove = async (tmdbId: string, title: string) => {
    const result = await removeFromListAction({ listId: list.id, tmdbId });
    if (!result.ok) return void toast.error(result.error);
    toast.success(`« ${title} » retiré`);
    router.refresh();
  };

  const destroy = async () => {
    if (!(await confirm({ title: "Supprimer cette liste ?", description: `« ${list.name} » sera supprimée (les films restent dans vos autres listes et votre journal).`, confirmLabel: "Supprimer", destructive: true })))
      return;
    const result = await deleteMovieListAction({ id: list.id });
    if (!result.ok) return void toast.error(result.error);
    router.push("/movies/lists");
  };

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold tracking-tight">{list.name}</h2>
          {list.description && <p className="mt-1 max-w-prose text-sm whitespace-pre-line text-muted">{list.description}</p>}
          <p className="mt-2 text-xs text-subtle">
            {list.items.length} film{list.items.length > 1 ? "s" : ""}
            {list.items.length > 0 && ` · ${watched} vu${watched > 1 ? "s" : ""} (${Math.round((watched / list.items.length) * 100)} %)`}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Pencil /> Modifier
          </Button>
          <Button variant="danger-ghost" size="icon" onClick={destroy} aria-label="Supprimer la liste">
            <Trash2 />
          </Button>
        </div>
      </div>

      {apiAvailable && <AddToList listId={list.id} existing={existing} onAdded={() => router.refresh()} />}

      {list.items.length === 0 ? (
        <EmptyState icon={ListVideo} title="Liste vide" description="Cherchez un film ci-dessus, ou ajoutez-le depuis sa fiche avec « Ajouter à une liste »." compact />
      ) : (
        <ol className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-5 md:grid-cols-5 xl:grid-cols-6">
          {list.items.map((item, index) => (
            <li key={item.tmdbId} className="group relative">
              <Link href={`/movies/film/${item.tmdbId}`} className="block outline-none">
                <MoviePoster
                  url={item.posterUrl}
                  title={item.title}
                  className="shadow-xs transition-[transform,box-shadow] duration-300 group-hover:-translate-y-1 group-hover:shadow-lg"
                />
                <p className="mt-2.5 truncate text-[13px] font-medium">
                  <span className="tabular mr-1 text-subtle">{index + 1}.</span>
                  {item.title}
                </p>
                <p className="text-xs text-muted">
                  {item.year ?? "—"}
                  {statuses[item.tmdbId] === "watched" ? " · vu" : ""}
                </p>
              </Link>
              <button
                type="button"
                onClick={() => remove(item.tmdbId, item.title)}
                aria-label={`Retirer ${item.title} de la liste`}
                className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-black/65 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-100"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ol>
      )}

      <ListEditor open={editing} onOpenChange={setEditing} list={list} onSaved={() => router.refresh()} />
    </>
  );
}
