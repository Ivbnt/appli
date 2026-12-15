import "server-only";
import type { MovieStatus } from "@/lib/domain";
import { db, isUniqueViolation, sql, type Tx } from "../db";
import { NotFoundError, UserError } from "../errors";
import { getMovieDetails, type MovieDetails } from "../integrations/movies";
import { getMovie, type Movie } from "./movies";

/*
 * Films façon Letterboxd : journal de visionnage, coups de cœur et listes.
 * Toutes les requêtes sont filtrées sur l'espace courant (jamais sur une donnée client).
 */

// ── Films de l'espace ────────────────────────────────────────────

async function findMovieByTmdb(q: Tx, workspaceId: string, tmdbId: string) {
  return q.maybe<{ id: string; status: MovieStatus }>(sql`
    SELECT id, status FROM movies WHERE workspace_id = ${workspaceId} AND external_id = ${tmdbId}`);
}

async function insertMovie(q: Tx, workspaceId: string, userId: string, details: MovieDetails, status: MovieStatus, watchedOn: string | null) {
  return q.one<{ id: string; status: MovieStatus }>(sql`
    INSERT INTO movies (workspace_id, external_id, title, poster_url, backdrop_url, year, genres, runtime, overview, status, watched_at, added_by_id)
    VALUES (${workspaceId}, ${details.externalId}, ${details.title}, ${details.posterUrl}, ${details.backdropUrl}, ${details.year},
            ${details.genres}::text[], ${details.runtime}, ${details.overview}, ${status}, ${watchedOn}, ${userId})
    ON CONFLICT (workspace_id, external_id) DO UPDATE SET external_id = EXCLUDED.external_id
    RETURNING id, status`);
}

/** Film TMDB de l'espace ; créé (métadonnées récupérées côté serveur) s'il n'existe pas encore. */
async function ensureMovie(workspaceId: string, userId: string, tmdbId: string, status: MovieStatus, watchedOn: string | null) {
  const existing = await findMovieByTmdb(db, workspaceId, tmdbId);
  if (existing) return existing;
  const details = await getMovieDetails(tmdbId);
  return insertMovie(db, workspaceId, userId, details, status, watchedOn);
}

export async function setWatchlist(workspaceId: string, userId: string, tmdbId: string, inWatchlist: boolean) {
  if (inWatchlist) {
    const movie = await ensureMovie(workspaceId, userId, tmdbId, "watchlist", null);
    if (movie.status === "watched") throw new UserError("Vous avez déjà vu ce film.");
    return;
  }
  // Retirer de « À regarder » : uniquement un film jamais vu (sans journal ni avis).
  await db.exec(sql`
    DELETE FROM movies m WHERE m.workspace_id = ${workspaceId} AND m.external_id = ${tmdbId} AND m.status = 'watchlist'
      AND NOT EXISTS (SELECT 1 FROM movie_logs l WHERE l.movie_id = m.id)
      AND NOT EXISTS (SELECT 1 FROM movie_reviews r WHERE r.movie_id = m.id)`);
}

/** ♥ Coup de cœur. Aimer un film qui n'est pas encore dans l'espace le marque comme vu (comme Letterboxd). */
export async function setLike(workspaceId: string, userId: string, tmdbId: string, liked: boolean) {
  if (liked) {
    const movie = await ensureMovie(workspaceId, userId, tmdbId, "watched", null);
    await db.exec(sql`INSERT INTO movie_likes (movie_id, user_id) VALUES (${movie.id}, ${userId}) ON CONFLICT DO NOTHING`);
  } else {
    await db.exec(sql`
      DELETE FROM movie_likes WHERE user_id = ${userId}
        AND movie_id IN (SELECT id FROM movies WHERE workspace_id = ${workspaceId} AND external_id = ${tmdbId})`);
  }
}

// ── Journal ──────────────────────────────────────────────────────

export type LogInput = {
  tmdbId?: string;
  movieId?: string;
  watchedOn: string;
  rating: number | null;
  liked: boolean;
  rewatch: boolean;
  review: string | null;
};

export async function logMovie(workspaceId: string, userId: string, input: LogInput): Promise<Movie> {
  // Récupération TMDB hors transaction (appel réseau).
  const details = input.tmdbId && !(await findMovieByTmdb(db, workspaceId, input.tmdbId)) ? await getMovieDetails(input.tmdbId) : null;

  const movieId = await db.tx(async (tx) => {
    let movie: { id: string } | null;
    if (input.movieId) {
      movie = await tx.maybe<{ id: string }>(sql`SELECT id FROM movies WHERE id = ${input.movieId} AND workspace_id = ${workspaceId} FOR UPDATE`);
    } else {
      movie = (await findMovieByTmdb(tx, workspaceId, input.tmdbId!)) ?? (details ? await insertMovie(tx, workspaceId, userId, details, "watched", input.watchedOn) : null);
    }
    if (!movie) throw new NotFoundError("Film");

    await tx.exec(sql`
      INSERT INTO movie_logs (workspace_id, movie_id, user_id, watched_on, rating, liked, rewatch, review)
      VALUES (${workspaceId}, ${movie.id}, ${userId}, ${input.watchedOn}, ${input.rating}, ${input.liked}, ${input.rewatch}, ${input.review})`);

    if (input.rating) {
      // La note la plus récente devient « votre note » du film (moyenne des deux membres).
      await tx.exec(sql`
        INSERT INTO movie_reviews (movie_id, user_id, rating, comment) VALUES (${movie.id}, ${userId}, ${input.rating}, ${input.review})
        ON CONFLICT (movie_id, user_id) DO UPDATE SET rating = EXCLUDED.rating, comment = COALESCE(EXCLUDED.comment, movie_reviews.comment)`);
    }
    if (input.liked) {
      await tx.exec(sql`INSERT INTO movie_likes (movie_id, user_id) VALUES (${movie.id}, ${userId}) ON CONFLICT DO NOTHING`);
    }
    await tx.exec(sql`
      UPDATE movies SET status = 'watched',
        watched_at = GREATEST(COALESCE(watched_at, ${input.watchedOn}::date), ${input.watchedOn}::date),
        rating = (SELECT avg(rating)::real FROM movie_reviews WHERE movie_id = ${movie.id})
      WHERE id = ${movie.id}`);
    return movie.id;
  });
  return (await getMovie(workspaceId, movieId))!;
}

export async function deleteLog(workspaceId: string, userId: string, logId: string) {
  const count = await db.exec(sql`DELETE FROM movie_logs WHERE id = ${logId} AND workspace_id = ${workspaceId} AND user_id = ${userId}`);
  if (!count) throw new NotFoundError("Entrée du journal");
}

export type LogEntry = {
  id: string;
  movieId: string;
  externalId: string | null;
  title: string;
  year: number | null;
  posterUrl: string | null;
  userId: string;
  watchedOn: string;
  rating: number | null;
  liked: boolean;
  rewatch: boolean;
  review: string | null;
};

const LOG_SELECT = sql`
  SELECT l.id, l.movie_id, m.external_id, m.title, m.year, m.poster_url, l.user_id, l.watched_on, l.rating, l.liked, l.rewatch, l.review
  FROM movie_logs l JOIN movies m ON m.id = l.movie_id`;

export function listLogs(workspaceId: string, limit = 500) {
  return db.many<LogEntry>(sql`${LOG_SELECT} WHERE l.workspace_id = ${workspaceId}
    ORDER BY l.watched_on DESC, l.created_at DESC LIMIT ${limit}`);
}

export type JournalStats = { total: number; thisYear: number; hours: number; liked: number; reviews: number };

export function journalStats(workspaceId: string) {
  return db.one<JournalStats>(sql`
    SELECT count(*)::int AS total,
           count(*) FILTER (WHERE l.watched_on >= date_trunc('year', current_date))::int AS this_year,
           COALESCE(round(sum(m.runtime) / 60.0), 0)::int AS hours,
           (SELECT count(*)::int FROM movie_likes k JOIN movies mm ON mm.id = k.movie_id WHERE mm.workspace_id = ${workspaceId}) AS liked,
           count(*) FILTER (WHERE l.review IS NOT NULL)::int AS reviews
    FROM movie_logs l JOIN movies m ON m.id = l.movie_id
    WHERE l.workspace_id = ${workspaceId}`);
}

// ── Fiche film : ce que l'espace en sait ─────────────────────────

export type FilmContext = {
  movie: Movie | null;
  logs: LogEntry[];
  likedBy: string[];
  lists: { id: string; name: string; contains: boolean }[];
};

export async function getFilmContext(workspaceId: string, tmdbId: string): Promise<FilmContext> {
  const row = await findMovieByTmdb(db, workspaceId, tmdbId);
  const [movie, logs, likes, lists] = await Promise.all([
    row ? getMovie(workspaceId, row.id) : null,
    row ? db.many<LogEntry>(sql`${LOG_SELECT} WHERE l.workspace_id = ${workspaceId} AND l.movie_id = ${row.id} ORDER BY l.watched_on DESC, l.created_at DESC`) : [],
    row ? db.many<{ userId: string }>(sql`SELECT user_id FROM movie_likes WHERE movie_id = ${row.id}`) : [],
    db.many<{ id: string; name: string; contains: boolean }>(sql`
      SELECT ml.id, ml.name, EXISTS (SELECT 1 FROM movie_list_items i WHERE i.list_id = ml.id AND i.tmdb_id = ${tmdbId}) AS contains
      FROM movie_lists ml WHERE ml.workspace_id = ${workspaceId} ORDER BY ml.updated_at DESC`),
  ]);
  return { movie, logs, likedBy: likes.map((l) => l.userId), lists };
}

/** Statut des films de l'espace, par identifiant TMDB (pastilles « vu » / « à voir » du catalogue). */
export async function statusByTmdb(workspaceId: string): Promise<Record<string, MovieStatus>> {
  const rows = await db.many<{ externalId: string; status: MovieStatus }>(sql`
    SELECT external_id, status FROM movies WHERE workspace_id = ${workspaceId} AND external_id IS NOT NULL`);
  return Object.fromEntries(rows.map((r) => [r.externalId, r.status]));
}

// ── Listes ───────────────────────────────────────────────────────

export type MovieListSummary = {
  id: string;
  name: string;
  description: string | null;
  count: number;
  posters: (string | null)[];
  updatedAt: Date;
};

export function listMovieLists(workspaceId: string) {
  return db.many<MovieListSummary>(sql`
    SELECT ml.id, ml.name, ml.description, ml.updated_at,
           (SELECT count(*)::int FROM movie_list_items i WHERE i.list_id = ml.id) AS count,
           COALESCE((SELECT json_agg(p.poster_url) FROM (
             SELECT poster_url FROM movie_list_items i WHERE i.list_id = ml.id ORDER BY position, added_at LIMIT 4) p), '[]') AS posters
    FROM movie_lists ml WHERE ml.workspace_id = ${workspaceId}
    ORDER BY ml.updated_at DESC`);
}

export type MovieListItem = { tmdbId: string; title: string; posterUrl: string | null; year: number | null; addedById: string | null };
export type MovieList = { id: string; name: string; description: string | null; createdById: string | null; items: MovieListItem[] };

export async function getMovieList(workspaceId: string, listId: string): Promise<MovieList | null> {
  const list = await db.maybe<Omit<MovieList, "items">>(sql`
    SELECT id, name, description, created_by_id FROM movie_lists WHERE id = ${listId} AND workspace_id = ${workspaceId}`);
  if (!list) return null;
  const items = await db.many<MovieListItem>(sql`
    SELECT tmdb_id, title, poster_url, year, added_by_id FROM movie_list_items
    WHERE list_id = ${listId} AND workspace_id = ${workspaceId} ORDER BY position, added_at`);
  return { ...list, items };
}

export async function createMovieList(workspaceId: string, userId: string, input: { name: string; description: string | null }) {
  return db.one<{ id: string }>(sql`
    INSERT INTO movie_lists (workspace_id, name, description, created_by_id)
    VALUES (${workspaceId}, ${input.name}, ${input.description}, ${userId}) RETURNING id`);
}

export async function updateMovieList(workspaceId: string, listId: string, input: { name: string; description: string | null }) {
  const count = await db.exec(sql`
    UPDATE movie_lists SET name = ${input.name}, description = ${input.description} WHERE id = ${listId} AND workspace_id = ${workspaceId}`);
  if (!count) throw new NotFoundError("Liste");
}

export async function deleteMovieList(workspaceId: string, listId: string) {
  const count = await db.exec(sql`DELETE FROM movie_lists WHERE id = ${listId} AND workspace_id = ${workspaceId}`);
  if (!count) throw new NotFoundError("Liste");
}

export async function addToList(workspaceId: string, userId: string, listId: string, tmdbId: string) {
  const list = await db.maybe<{ id: string }>(sql`SELECT id FROM movie_lists WHERE id = ${listId} AND workspace_id = ${workspaceId}`);
  if (!list) throw new NotFoundError("Liste");
  // Instantané construit côté serveur à partir de TMDB : le navigateur ne fournit que l'identifiant.
  const details = await getMovieDetails(tmdbId);
  try {
    await db.tx(async (tx) => {
      await tx.exec(sql`
        INSERT INTO movie_list_items (workspace_id, list_id, tmdb_id, title, poster_url, year, position, added_by_id)
        VALUES (${workspaceId}, ${listId}, ${details.externalId}, ${details.title}, ${details.posterUrl}, ${details.year},
                (SELECT COALESCE(max(position), 0) + 1 FROM movie_list_items WHERE list_id = ${listId}), ${userId})`);
      await tx.exec(sql`UPDATE movie_lists SET updated_at = now() WHERE id = ${listId}`);
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new UserError("Ce film est déjà dans la liste.");
    throw error;
  }
  return { tmdbId: details.externalId, title: details.title, posterUrl: details.posterUrl, year: details.year, addedById: userId } satisfies MovieListItem;
}

export async function removeFromList(workspaceId: string, listId: string, tmdbId: string) {
  const count = await db.exec(sql`DELETE FROM movie_list_items WHERE list_id = ${listId} AND workspace_id = ${workspaceId} AND tmdb_id = ${tmdbId}`);
  if (!count) throw new NotFoundError("Film");
}
