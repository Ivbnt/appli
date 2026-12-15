import { z } from "zod";
import { MOVIE_STATUS_VALUES } from "@/lib/domain";
import { id, optionalDateOnly, optionalText, requiredText } from "./common";

export const addMovieFromApiSchema = z.object({
  externalId: z.string().regex(/^\d{1,10}$/),
  status: z.enum(MOVIE_STATUS_VALUES),
});

export const manualMovieSchema = z.object({
  title: requiredText(200, "Indiquez le titre du film."),
  year: z.number().int().min(1870).max(2200).nullable(),
  genres: z.array(z.string().trim().min(1).max(40)).max(8),
  runtime: z.number().int().min(1).max(1000).nullable(),
  overview: optionalText(3000),
  status: z.enum(MOVIE_STATUS_VALUES),
});

export const updateMovieSchema = z.object({
  id,
  status: z.enum(MOVIE_STATUS_VALUES),
  watchedAt: optionalDateOnly,
  notes: optionalText(3000),
});

export const reviewSchema = z.object({
  movieId: id,
  rating: z.number().int().min(1).max(10),
  comment: optionalText(2000),
});

export const movieIdSchema = z.object({ id });

const tmdbId = z.string().regex(/^\d{1,10}$/);

/** Ajout au journal : un film TMDB (tmdbId) ou un film déjà dans l'espace (movieId). */
export const logMovieSchema = z
  .object({
    tmdbId: tmdbId.optional(),
    movieId: id.optional(),
    watchedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."),
    rating: z.number().int().min(1).max(10).nullable(),
    liked: z.boolean(),
    rewatch: z.boolean(),
    review: optionalText(5000),
  })
  .refine((value) => Boolean(value.tmdbId) !== Boolean(value.movieId), "Film manquant.");

export const logIdSchema = z.object({ id });

export const likeMovieSchema = z.object({ tmdbId, liked: z.boolean() });

export const watchlistToggleSchema = z.object({ tmdbId, inWatchlist: z.boolean() });

export const movieListSchema = z.object({
  name: requiredText(100, "Donnez un nom à la liste."),
  description: optionalText(1000),
});

export const updateMovieListSchema = movieListSchema.extend({ id });

export const movieListIdSchema = z.object({ id });

export const listItemSchema = z.object({ listId: id, tmdbId });
