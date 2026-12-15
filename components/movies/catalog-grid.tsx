import { Check, Clock } from "lucide-react";
import Link from "next/link";
import type { MovieStatus } from "@/lib/domain";
import type { CatalogMovie } from "@/server/integrations/movies";
import { MoviePoster } from "./movie-poster";

/** Grille d'affiches du catalogue TMDB ; chaque affiche mène à la fiche du film. */
export function CatalogGrid({ movies, statuses }: { movies: CatalogMovie[]; statuses: Record<string, MovieStatus> }) {
  return (
    <ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-5 md:grid-cols-5 xl:grid-cols-6">
      {movies.map((movie) => {
        const status = statuses[movie.externalId];
        return (
          <li key={movie.externalId}>
            <Link href={`/movies/film/${movie.externalId}`} className="group block outline-none">
              <div className="relative">
                <MoviePoster
                  url={movie.posterUrl}
                  title={movie.title}
                  className="shadow-xs transition-[transform,box-shadow] duration-300 ease-out group-hover:-translate-y-1 group-hover:shadow-lg group-focus-visible:ring-2 group-focus-visible:ring-ring"
                />
                {status && (
                  <span
                    className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-sm"
                    title={status === "watched" ? "Vu" : "À regarder"}
                  >
                    {status === "watched" ? <Check className="size-3.5" /> : <Clock className="size-3.5" />}
                  </span>
                )}
              </div>
              <p className="mt-2.5 truncate text-[13px] font-medium">{movie.title}</p>
              <p className="tabular text-xs text-muted">
                {movie.year ?? "—"}
                {movie.voteAverage ? ` · ★ ${String(Math.round(movie.voteAverage * 5) / 10).replace(".", ",")}` : ""}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
