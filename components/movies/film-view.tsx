"use client";

import { Check, Clock, Eye, Heart, ListPlus, NotebookPen, Play, Repeat, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { useMembers, useShell } from "@/components/layout/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Dropdown, DropdownCheckboxItem, DropdownContent, DropdownItem, DropdownLabel, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { formatDay } from "@/lib/dates";
import type { MovieStatus } from "@/lib/domain";
import { cn, formatDuration } from "@/lib/utils";
import { addToListAction, deleteLogAction, likeMovieAction, removeFromListAction, watchlistToggleAction } from "@/server/actions/movies";
import type { MovieFull, Person } from "@/server/integrations/movies";
import type { FilmContext } from "@/server/services/movie-journal";
import { CatalogGrid } from "./catalog-grid";
import { LogMovie } from "./log-movie";
import { MoviePoster } from "./movie-poster";
import { Stars } from "./stars";

function PersonCard({ person }: { person: Person }) {
  return (
    <li className="w-24 shrink-0">
      <div className="aspect-[2/3] overflow-hidden rounded-xl bg-surface-muted ring-1 ring-border">
        {person.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- photo TMDB
          <img src={person.photoUrl} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-lg font-semibold text-subtle">{person.name.slice(0, 1)}</div>
        )}
      </div>
      <p className="mt-1.5 truncate text-xs font-medium">{person.name}</p>
      {person.role && <p className="truncate text-xs text-muted">{person.role}</p>}
    </li>
  );
}

function Providers({ label, items }: { label: string; items: { name: string; logoUrl: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="mb-2 text-xs text-muted">{label}</p>
      <ul className="flex flex-wrap gap-2">
        {items.map((p) => (
          <li key={p.name} title={p.name}>
            {/* eslint-disable-next-line @next/next/no-img-element -- logo TMDB */}
            <img src={p.logoUrl} alt={p.name} className="size-10 rounded-lg ring-1 ring-border" loading="lazy" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FilmView({ film, context, statuses }: { film: MovieFull; context: FilmContext; statuses: Record<string, MovieStatus> }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { user } = useShell();
  const members = useMembers();
  const [logging, setLogging] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const { movie, logs, likedBy, lists } = context;
  const status = movie?.status ?? null;
  const liked = likedBy.includes(user.id);
  const myReview = movie?.reviews.find((r) => r.userId === user.id) ?? null;
  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? "—";

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success?: string) =>
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) return void toast.error(result.error ?? "Une erreur est survenue.");
      if (success) toast.success(success);
      router.refresh();
    });

  const toggleList = (list: { id: string; name: string; contains: boolean }) =>
    run(
      () => (list.contains ? removeFromListAction({ listId: list.id, tmdbId: film.externalId }) : addToListAction({ listId: list.id, tmdbId: film.externalId })),
      list.contains ? `Retiré de « ${list.name} »` : `Ajouté à « ${list.name} »`,
    );

  const removeLog = async (id: string) => {
    if (!(await confirm({ title: "Supprimer cette entrée du journal ?", confirmLabel: "Supprimer", destructive: true }))) return;
    run(() => deleteLogAction({ id }), "Entrée supprimée");
  };

  const facts = [film.year, film.runtime ? formatDuration(film.runtime) : null, film.countries.join(", ") || null].filter(Boolean);

  return (
    <article>
      {/* En-tête */}
      <div className="relative -mx-4 overflow-hidden sm:mx-0 sm:rounded-3xl">
        {film.backdropUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- image TMDB
          <img src={film.backdropUrl} alt="" className="absolute inset-0 size-full object-cover opacity-40 blur-[1px]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/85 to-background/30" />
        <div className="relative flex flex-col gap-6 px-4 pt-16 pb-6 sm:flex-row sm:px-8 sm:pt-28 sm:pb-8">
          <MoviePoster url={film.posterUrl} title={film.title} className="w-36 shrink-0 shadow-xl sm:w-48" />
          <div className="min-w-0 self-end">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{film.title}</h2>
            {film.originalTitle && <p className="mt-1 text-sm text-muted italic">{film.originalTitle}</p>}
            <p className="mt-2 text-sm text-muted">
              {facts.join(" · ")}
              {film.directors.length > 0 && (
                <>
                  {" · Réalisé par "}
                  <span className="font-medium text-foreground">{film.directors.map((d) => d.name).join(", ")}</span>
                </>
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {film.genres.map((g) => (
                <Badge key={g} tone="outline">
                  {g}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {film.tagline && <p className="mb-3 text-sm font-medium tracking-wide text-muted uppercase">{film.tagline}</p>}
          {film.overview ? <p className="max-w-prose leading-relaxed">{film.overview}</p> : <p className="text-muted">Pas de synopsis disponible.</p>}

          {/* Notes du couple */}
          {movie && movie.reviews.length > 0 && (
            <section className="mt-10">
              <h3 className="mb-3 text-sm font-semibold">Vos notes</h3>
              <ul className="flex flex-col gap-3">
                {movie.reviews.map((r) => {
                  const m = members.find((x) => x.id === r.userId);
                  return (
                    <li key={r.userId} className="flex items-start gap-3 rounded-xl bg-surface-muted p-3">
                      <Avatar name={m?.name ?? "?"} src={m?.avatarUrl ?? null} size="sm" />
                      <div className="min-w-0 text-sm">
                        <p className="flex items-center gap-2 font-medium">
                          {m?.name ?? "—"} <Stars value={r.rating} />
                          {likedBy.includes(r.userId) && <Heart className="size-3.5 fill-rose-500 text-rose-500" aria-label="Coup de cœur" />}
                        </p>
                        {r.comment && <p className="mt-1 whitespace-pre-line text-muted">{r.comment}</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Journal de ce film */}
          {logs.length > 0 && (
            <section className="mt-10">
              <h3 className="mb-3 text-sm font-semibold">Votre historique</h3>
              <ul className="divide-y divide-border rounded-xl border border-border">
                {logs.map((log) => (
                  <li key={log.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                    <span className="tabular w-28 shrink-0 text-muted">{formatDay(log.watchedOn, "medium")}</span>
                    <span className="min-w-0 flex-1 truncate">{memberName(log.userId)}</span>
                    {log.rewatch && <Repeat className="size-3.5 text-muted" aria-label="Revisionnage" />}
                    {log.liked && <Heart className="size-3.5 fill-rose-500 text-rose-500" aria-label="Coup de cœur" />}
                    <Stars value={log.rating} size="xs" />
                    {log.userId === user.id && (
                      <button type="button" onClick={() => removeLog(log.id)} aria-label="Supprimer cette entrée" className="text-subtle hover:text-danger">
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {film.cast.length > 0 && (
            <section className="mt-10">
              <h3 className="mb-3 text-sm font-semibold">Casting</h3>
              <ul className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
                {film.cast.map((p) => (
                  <PersonCard key={`${p.id}-${p.role}`} person={p} />
                ))}
              </ul>
            </section>
          )}

          {(film.directors.length > 0 || film.crew.length > 0) && (
            <section className="mt-8">
              <h3 className="mb-3 text-sm font-semibold">Équipe</h3>
              <ul className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
                {[...film.directors, ...film.crew].map((p) => (
                  <PersonCard key={`${p.id}-${p.role}`} person={p} />
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Panneau d'actions */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className={cn("flex flex-col items-center gap-1.5 rounded-xl py-3", status === "watched" ? "text-success" : "text-muted")}>
                {status === "watched" ? <Check className="size-5" /> : <Eye className="size-5" />}
                {status === "watched" ? "Vu" : "Pas vu"}
              </div>
              <button
                type="button"
                disabled={pending}
                aria-pressed={liked}
                onClick={() => run(() => likeMovieAction({ tmdbId: film.externalId, liked: !liked }))}
                className={cn("flex flex-col items-center gap-1.5 rounded-xl py-3 transition-colors hover:bg-surface-hover", liked ? "text-rose-500" : "text-muted")}
              >
                <Heart className={cn("size-5", liked && "fill-current")} />
                {liked ? "Aimé" : "J'aime"}
              </button>
              <button
                type="button"
                disabled={pending || status === "watched"}
                aria-pressed={status === "watchlist"}
                onClick={() =>
                  run(
                    () => watchlistToggleAction({ tmdbId: film.externalId, inWatchlist: status !== "watchlist" }),
                    status === "watchlist" ? "Retiré de « À regarder »" : "Ajouté à « À regarder »",
                  )
                }
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl py-3 transition-colors hover:bg-surface-hover disabled:opacity-40",
                  status === "watchlist" ? "text-accent" : "text-muted",
                )}
              >
                <Clock className="size-5" />
                {status === "watchlist" ? "À regarder ✓" : "À regarder"}
              </button>
            </div>
            {myReview && (
              <p className="mt-2 flex items-center justify-center gap-2 text-xs text-muted">
                Votre note <Stars value={myReview.rating} />
              </p>
            )}
            <Button className="mt-3 w-full" onClick={() => setLogging(true)}>
              <NotebookPen /> {status === "watched" ? "Noter / revoir" : "J'ai vu ce film"}
            </Button>
            <Dropdown>
              <DropdownTrigger asChild>
                <Button variant="secondary" className="mt-2 w-full" disabled={pending}>
                  <ListPlus /> Ajouter à une liste
                </Button>
              </DropdownTrigger>
              <DropdownContent align="center" className="w-64">
                {lists.length > 0 && <DropdownLabel>Vos listes</DropdownLabel>}
                {lists.map((list) => (
                  <DropdownCheckboxItem key={list.id} checked={list.contains} onSelect={(e) => { e.preventDefault(); toggleList(list); }}>
                    {list.name}
                  </DropdownCheckboxItem>
                ))}
                {lists.length > 0 && <DropdownSeparator />}
                <DropdownItem asChild>
                  <Link href="/movies/lists?new=1">Nouvelle liste…</Link>
                </DropdownItem>
              </DropdownContent>
            </Dropdown>
            {film.trailerUrl && (
              <Button variant="ghost" className="mt-2 w-full" asChild>
                <a href={film.trailerUrl} target="_blank" rel="noreferrer">
                  <Play /> Bande-annonce
                </a>
              </Button>
            )}
          </div>

          {film.voteAverage !== null && (
            <div className="rounded-2xl border border-border bg-surface p-4">
              <p className="text-xs text-muted">Note des spectateurs TMDB</p>
              <p className="mt-1 flex items-center gap-2">
                <span className="tabular text-2xl font-semibold">{String(Math.round(film.voteAverage * 5) / 10).replace(".", ",")}</span>
                <Stars value={film.voteAverage} size="md" />
              </p>
              <p className="mt-0.5 text-xs text-subtle">{film.voteCount.toLocaleString("fr-FR")} votes</p>
            </div>
          )}

          {(film.providers.stream.length > 0 || film.providers.rent.length > 0 || film.providers.buy.length > 0) && (
            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4">
              <p className="text-sm font-semibold">Où le regarder</p>
              <Providers label="En streaming" items={film.providers.stream} />
              <Providers label="Location" items={film.providers.rent} />
              <Providers label="Achat" items={film.providers.buy} />
              <p className="text-[11px] text-subtle">
                En France · données{" "}
                {film.providers.link ? (
                  <a href={film.providers.link} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                    JustWatch
                  </a>
                ) : (
                  "JustWatch"
                )}
              </p>
            </div>
          )}
        </aside>
      </div>

      {film.recommendations.length > 0 && (
        <section className="mt-14">
          <h3 className="mb-4 text-sm font-semibold">Si vous avez aimé…</h3>
          <CatalogGrid movies={film.recommendations} statuses={statuses} />
        </section>
      )}

      <LogMovie
        open={logging}
        onOpenChange={setLogging}
        target={{ tmdbId: film.externalId }}
        title={film.title}
        alreadyWatched={status === "watched"}
        initialRating={myReview?.rating ?? null}
        initialLiked={liked}
        onLogged={() => router.refresh()}
      />
    </article>
  );
}
