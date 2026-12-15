import { KeyRound } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

/** Affiché quand la clé TMDB (MOVIE_API_KEY) n'est pas configurée. */
export function TmdbMissing() {
  return (
    <EmptyState
      icon={KeyRound}
      title="Catalogue de films non configuré"
      description="Créez une clé gratuite sur themoviedb.org (Paramètres → API), puis renseignez MOVIE_API_KEY dans le fichier .env et redémarrez l'application."
    />
  );
}

/** Mention exigée par les conditions d'utilisation de l'API TMDB. */
export function TmdbAttribution() {
  return (
    <p className="mt-10 text-center text-xs text-subtle">
      Données films fournies par{" "}
      <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-muted">
        TMDB
      </a>
      . Ce produit utilise l&apos;API TMDB mais n&apos;est ni approuvé ni certifié par TMDB.
    </p>
  );
}
