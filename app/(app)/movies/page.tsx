import type { Metadata } from "next";
import { Suspense } from "react";
import { MoviesView } from "@/components/movies/movies-view";
import { requireWorkspace } from "@/server/auth/guards";
import { integrations } from "@/server/env";
import { listMovies, movieStats } from "@/server/services/movies";

export const metadata: Metadata = { title: "Films" };

export default async function MoviesPage() {
  const ctx = await requireWorkspace();
  const [movies, stats] = await Promise.all([listMovies(ctx.workspace.id), movieStats(ctx.workspace.id)]);
  return (
    <Suspense>
      <MoviesView initialMovies={movies} stats={stats} apiAvailable={integrations.movies()} />
    </Suspense>
  );
}
