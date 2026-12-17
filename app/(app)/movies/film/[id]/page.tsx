import { ArrowLeft, Film } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FilmView } from "@/components/movies/film-view";
import { TmdbAttribution, TmdbMissing } from "@/components/movies/tmdb-missing";
import { EmptyState } from "@/components/ui/empty-state";
import { requireWorkspace } from "@/server/auth/guards";
import { integrations } from "@/server/env";
import { getMovieFull, type MovieFull } from "@/server/integrations/movies";
import { getFilmContext, statusByTmdb } from "@/server/services/movie-journal";

export const metadata: Metadata = { title: "Film" };

export default async function FilmPage({ params }: PageProps<"/movies/film/[id]">) {
  const ctx = await requireWorkspace();
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id)) notFound();
  if (!integrations.movies()) return <TmdbMissing />;

  let film: MovieFull;
  try {
    film = await getMovieFull(id);
  } catch (error) {
    if (error instanceof Error && error.message === "TMDB 404") notFound();
    console.error("[movies:film]", error);
    return <EmptyState icon={Film} title="Fiche indisponible" description="Le catalogue ne répond pas pour le moment. Réessayez dans un instant." />;
  }
  const [context, statuses] = await Promise.all([getFilmContext(ctx.workspace.id, id), statusByTmdb(ctx.workspace.id)]);

  return (
    <>
      <Link href="/movies/explore" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> Explorer
      </Link>
      <FilmView film={film} context={context} statuses={statuses} />
      <TmdbAttribution />
    </>
  );
}
