import "server-only";
import { env } from "../env";

export type MovieSearchResult = {
  externalId: string;
  title: string;
  originalTitle: string | null;
  year: number | null;
  posterUrl: string | null;
  overview: string | null;
};

export type MovieDetails = MovieSearchResult & {
  genres: string[];
  runtime: number | null;
  backdropUrl: string | null;
};

const BASE = "https://api.themoviedb.org/3";
const IMAGE = "https://image.tmdb.org/t/p";

export class MovieApiUnavailable extends Error {
  constructor() {
    super("Recherche de films indisponible : configurez MOVIE_API_KEY (clé TMDB) dans le fichier .env.");
  }
}

/** Requête TMDB : accepte une clé v3 (paramètre) ou un jeton de lecture v4 (en-tête Bearer). */
async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const key = env().MOVIE_API_KEY;
  if (!key) throw new MovieApiUnavailable();
  const url = new URL(BASE + path);
  url.searchParams.set("language", "fr-FR");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const headers: Record<string, string> = { Accept: "application/json" };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  else url.searchParams.set("api_key", key);
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(8000), next: { revalidate: 3600 } });
  if (!response.ok) throw new Error(`TMDB ${response.status}`);
  return response.json() as Promise<T>;
}

type TmdbMovie = {
  id: number;
  title: string;
  original_title?: string;
  release_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  overview?: string;
  runtime?: number | null;
  genres?: { id: number; name: string }[];
};

const year = (date?: string) => (date && /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null);

export async function searchMovies(query: string): Promise<MovieSearchResult[]> {
  const data = await tmdb<{ results: TmdbMovie[] }>("/search/movie", { query, include_adult: "false", page: "1" });
  return data.results.slice(0, 12).map((movie) => ({
    externalId: String(movie.id),
    title: movie.title,
    originalTitle: movie.original_title && movie.original_title !== movie.title ? movie.original_title : null,
    year: year(movie.release_date),
    posterUrl: movie.poster_path ? `${IMAGE}/w342${movie.poster_path}` : null,
    overview: movie.overview || null,
  }));
}

export async function getMovieDetails(externalId: string): Promise<MovieDetails> {
  if (!/^\d{1,10}$/.test(externalId)) throw new Error("Identifiant TMDB invalide");
  const movie = await tmdb<TmdbMovie>(`/movie/${externalId}`);
  return {
    externalId: String(movie.id),
    title: movie.title,
    originalTitle: movie.original_title && movie.original_title !== movie.title ? movie.original_title : null,
    year: year(movie.release_date),
    posterUrl: movie.poster_path ? `${IMAGE}/w500${movie.poster_path}` : null,
    backdropUrl: movie.backdrop_path ? `${IMAGE}/w1280${movie.backdrop_path}` : null,
    overview: movie.overview || null,
    runtime: movie.runtime || null,
    genres: (movie.genres ?? []).map((g) => g.name),
  };
}

// ── Catalogue façon Letterboxd ───────────────────────────────────

export type CatalogMovie = {
  externalId: string;
  title: string;
  year: number | null;
  posterUrl: string | null;
  voteAverage: number | null;
};

export type CatalogPage = { results: CatalogMovie[]; page: number; totalPages: number; totalResults: number };

export const CATALOG_LISTS = {
  trending: { label: "Tendances", path: "/trending/movie/week" },
  popular: { label: "Populaires", path: "/movie/popular" },
  top_rated: { label: "Les mieux notés", path: "/movie/top_rated" },
  now_playing: { label: "À l'affiche", path: "/movie/now_playing" },
  upcoming: { label: "Prochainement", path: "/movie/upcoming" },
} as const;
export type CatalogList = keyof typeof CATALOG_LISTS;

export const CATALOG_SORTS = {
  "popularity.desc": "Popularité",
  "vote_average.desc": "Note",
  "primary_release_date.desc": "Plus récents",
  "primary_release_date.asc": "Plus anciens",
} as const;
export type CatalogSort = keyof typeof CATALOG_SORTS;

type TmdbPage = { page: number; total_pages: number; total_results: number; results: (TmdbMovie & { vote_average?: number })[] };

/** TMDB plafonne la pagination à 500 pages. */
const MAX_PAGE = 500;

function toCatalogPage(data: TmdbPage): CatalogPage {
  return {
    page: data.page,
    totalPages: Math.min(data.total_pages, MAX_PAGE),
    totalResults: data.total_results,
    results: data.results.map((movie) => ({
      externalId: String(movie.id),
      title: movie.title,
      year: year(movie.release_date),
      posterUrl: movie.poster_path ? `${IMAGE}/w342${movie.poster_path}` : null,
      voteAverage: movie.vote_average ? Math.round(movie.vote_average * 10) / 10 : null,
    })),
  };
}

const pageParam = (page: number) => String(Math.min(Math.max(1, Math.trunc(page) || 1), MAX_PAGE));

export async function searchCatalog(query: string, page = 1): Promise<CatalogPage> {
  return toCatalogPage(await tmdb<TmdbPage>("/search/movie", { query, include_adult: "false", page: pageParam(page) }));
}

export async function browseCatalog(list: CatalogList, page = 1): Promise<CatalogPage> {
  return toCatalogPage(await tmdb<TmdbPage>(CATALOG_LISTS[list].path, { page: pageParam(page), region: "FR" }));
}

export async function discoverCatalog(filters: { genre?: number; year?: number; sort: CatalogSort }, page = 1): Promise<CatalogPage> {
  const params: Record<string, string> = { include_adult: "false", sort_by: filters.sort, page: pageParam(page) };
  if (filters.genre) params.with_genres = String(filters.genre);
  if (filters.year) params.primary_release_year = String(filters.year);
  // Évite que les films notés par une poignée de votants dominent le tri par note.
  if (filters.sort === "vote_average.desc") params["vote_count.gte"] = "300";
  return toCatalogPage(await tmdb<TmdbPage>("/discover/movie", params));
}

export async function getGenres(): Promise<{ id: number; name: string }[]> {
  const data = await tmdb<{ genres: { id: number; name: string }[] }>("/genre/movie/list");
  return data.genres;
}

export type Person = { id: number; name: string; role: string | null; photoUrl: string | null };
export type Provider = { name: string; logoUrl: string };

export type MovieFull = MovieDetails & {
  tagline: string | null;
  releaseDate: string | null;
  voteAverage: number | null;
  voteCount: number;
  directors: Person[];
  cast: Person[];
  crew: Person[];
  trailerUrl: string | null;
  providers: { link: string | null; stream: Provider[]; rent: Provider[]; buy: Provider[] };
  recommendations: CatalogMovie[];
  countries: string[];
};

type TmdbFull = TmdbMovie & {
  tagline?: string;
  vote_average?: number;
  vote_count?: number;
  production_countries?: { name: string }[];
  credits?: {
    cast?: { id: number; name: string; character?: string; profile_path?: string | null; order?: number }[];
    crew?: { id: number; name: string; job?: string; profile_path?: string | null }[];
  };
  videos?: { results?: { key: string; site: string; type: string; official?: boolean; iso_639_1?: string }[] };
  recommendations?: TmdbPage;
  "watch/providers"?: {
    results?: Record<string, { link?: string } & Partial<Record<"flatrate" | "rent" | "buy", { provider_name: string; logo_path: string }[]>>>;
  };
};

const photo = (path?: string | null) => (path ? `${IMAGE}/w185${path}` : null);
const providers = (list?: { provider_name: string; logo_path: string }[]) =>
  (list ?? []).slice(0, 8).map((p) => ({ name: p.provider_name, logoUrl: `${IMAGE}/w92${p.logo_path}` }));

/** Fiche complète d'un film : générique, bande-annonce, plateformes (France) et recommandations. */
export async function getMovieFull(externalId: string): Promise<MovieFull> {
  if (!/^\d{1,10}$/.test(externalId)) throw new Error("Identifiant TMDB invalide");
  const movie = await tmdb<TmdbFull>(`/movie/${externalId}`, {
    append_to_response: "credits,videos,recommendations,watch/providers",
    include_video_language: "fr,en,null",
  });
  const crew = movie.credits?.crew ?? [];
  const videos = (movie.videos?.results ?? []).filter((v) => v.site === "YouTube" && /^[\w-]{6,20}$/.test(v.key));
  const trailer =
    videos.find((v) => v.type === "Trailer" && v.iso_639_1 === "fr") ??
    videos.find((v) => v.type === "Trailer" && v.official) ??
    videos.find((v) => v.type === "Trailer") ??
    videos.find((v) => v.type === "Teaser");
  const fr = movie["watch/providers"]?.results?.FR;
  const KEY_JOBS = ["Screenplay", "Writer", "Director of Photography", "Original Music Composer", "Editor", "Producer"];
  const JOB_FR: Record<string, string> = {
    Screenplay: "Scénario",
    Writer: "Scénario",
    "Director of Photography": "Photographie",
    "Original Music Composer": "Musique",
    Editor: "Montage",
    Producer: "Production",
  };
  const seen = new Set<string>();
  const keyCrew = crew
    .filter((c) => c.job && KEY_JOBS.includes(c.job))
    .sort((a, b) => KEY_JOBS.indexOf(a.job!) - KEY_JOBS.indexOf(b.job!))
    .filter((c) => {
      const k = `${c.id}:${JOB_FR[c.job!]}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 8)
    .map((c) => ({ id: c.id, name: c.name, role: JOB_FR[c.job!] ?? c.job ?? null, photoUrl: photo(c.profile_path) }));

  return {
    externalId: String(movie.id),
    title: movie.title,
    originalTitle: movie.original_title && movie.original_title !== movie.title ? movie.original_title : null,
    year: year(movie.release_date),
    releaseDate: movie.release_date || null,
    posterUrl: movie.poster_path ? `${IMAGE}/w500${movie.poster_path}` : null,
    backdropUrl: movie.backdrop_path ? `${IMAGE}/w1280${movie.backdrop_path}` : null,
    overview: movie.overview || null,
    tagline: movie.tagline || null,
    runtime: movie.runtime || null,
    genres: (movie.genres ?? []).map((g) => g.name),
    voteAverage: movie.vote_average ? Math.round(movie.vote_average * 10) / 10 : null,
    voteCount: movie.vote_count ?? 0,
    countries: (movie.production_countries ?? []).map((c) => c.name).slice(0, 3),
    directors: crew
      .filter((c) => c.job === "Director")
      .map((c) => ({ id: c.id, name: c.name, role: "Réalisation", photoUrl: photo(c.profile_path) })),
    cast: (movie.credits?.cast ?? [])
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .slice(0, 16)
      .map((c) => ({ id: c.id, name: c.name, role: c.character || null, photoUrl: photo(c.profile_path) })),
    crew: keyCrew,
    trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
    providers: {
      link: fr?.link && /^https:\/\/www\.themoviedb\.org\//.test(fr.link) ? fr.link : null,
      stream: providers(fr?.flatrate),
      rent: providers(fr?.rent),
      buy: providers(fr?.buy),
    },
    recommendations: movie.recommendations ? toCatalogPage(movie.recommendations).results.slice(0, 12) : [],
  };
}
