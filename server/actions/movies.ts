"use server";

import { revalidatePath } from "next/cache";
import {
  addMovieFromApiSchema,
  likeMovieSchema,
  listItemSchema,
  logIdSchema,
  logMovieSchema,
  manualMovieSchema,
  movieIdSchema,
  movieListIdSchema,
  movieListSchema,
  reviewSchema,
  updateMovieListSchema,
  updateMovieSchema,
  watchlistToggleSchema,
} from "@/lib/validation/movies";
import { UserError } from "../errors";
import { MovieApiUnavailable } from "../integrations/movies";
import { workspaceAction } from "../safe-action";
import { evaluateBadges } from "../services/badges";
import * as journal from "../services/movie-journal";
import * as movies from "../services/movies";

const refresh = () => {
  revalidatePath("/movies", "layout");
  revalidatePath("/");
};

/** Erreurs TMDB → message lisible (sans divulguer le détail technique). */
async function withTmdb<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof MovieApiUnavailable) throw new UserError(error.message);
    if (error instanceof UserError) throw error;
    console.error("[movies] TMDB", error);
    throw new UserError("Impossible de récupérer ce film pour le moment. Réessayez dans un instant.");
  }
}

export const addMovieAction = workspaceAction(addMovieFromApiSchema, async ({ externalId, status }, ctx) => {
  try {
    const movie = await movies.addMovieFromApi(ctx.workspace.id, ctx.user.id, externalId, status);
    if (status === "watched") await evaluateBadges(ctx.workspace.id);
    refresh();
    return movie;
  } catch (error) {
    if (error instanceof MovieApiUnavailable) throw new UserError(error.message);
    if (error instanceof UserError) throw error;
    console.error("[movies] TMDB", error);
    throw new UserError("Impossible de récupérer ce film pour le moment. Réessayez ou ajoutez-le manuellement.");
  }
});

export const addManualMovieAction = workspaceAction(manualMovieSchema, async (input, ctx) => {
  const movie = await movies.addManualMovie(ctx.workspace.id, ctx.user.id, input);
  if (input.status === "watched") await evaluateBadges(ctx.workspace.id);
  refresh();
  return movie;
});

export const updateMovieAction = workspaceAction(updateMovieSchema, async ({ id, ...input }, ctx) => {
  const movie = await movies.updateMovie(ctx.workspace.id, id, input);
  if (movie.status === "watched") await evaluateBadges(ctx.workspace.id);
  refresh();
  return movie;
});

export const reviewMovieAction = workspaceAction(reviewSchema, async ({ movieId, rating, comment }, ctx) => {
  const movie = await movies.reviewMovie(ctx.workspace.id, ctx.user.id, movieId, rating, comment);
  await evaluateBadges(ctx.workspace.id);
  refresh();
  return movie;
});

export const deleteMovieAction = workspaceAction(movieIdSchema, async ({ id }, ctx) => {
  await movies.deleteMovie(ctx.workspace.id, id);
  refresh();
});

// ── Façon Letterboxd ─────────────────────────────────────────────

export const logMovieAction = workspaceAction(logMovieSchema, async (input, ctx) => {
  const movie = await withTmdb(() => journal.logMovie(ctx.workspace.id, ctx.user.id, input));
  await evaluateBadges(ctx.workspace.id);
  refresh();
  return movie;
});

export const deleteLogAction = workspaceAction(logIdSchema, async ({ id }, ctx) => {
  await journal.deleteLog(ctx.workspace.id, ctx.user.id, id);
  refresh();
});

export const likeMovieAction = workspaceAction(likeMovieSchema, async ({ tmdbId, liked }, ctx) => {
  await withTmdb(() => journal.setLike(ctx.workspace.id, ctx.user.id, tmdbId, liked));
  refresh();
});

export const watchlistToggleAction = workspaceAction(watchlistToggleSchema, async ({ tmdbId, inWatchlist }, ctx) => {
  await withTmdb(() => journal.setWatchlist(ctx.workspace.id, ctx.user.id, tmdbId, inWatchlist));
  refresh();
});

export const createMovieListAction = workspaceAction(movieListSchema, async (input, ctx) => {
  const list = await journal.createMovieList(ctx.workspace.id, ctx.user.id, input);
  refresh();
  return list;
});

export const updateMovieListAction = workspaceAction(updateMovieListSchema, async ({ id, ...input }, ctx) => {
  await journal.updateMovieList(ctx.workspace.id, id, input);
  refresh();
});

export const deleteMovieListAction = workspaceAction(movieListIdSchema, async ({ id }, ctx) => {
  await journal.deleteMovieList(ctx.workspace.id, id);
  refresh();
});

export const addToListAction = workspaceAction(listItemSchema, async ({ listId, tmdbId }, ctx) => {
  const item = await withTmdb(() => journal.addToList(ctx.workspace.id, ctx.user.id, listId, tmdbId));
  refresh();
  return item;
});

export const removeFromListAction = workspaceAction(listItemSchema, async ({ listId, tmdbId }, ctx) => {
  await journal.removeFromList(ctx.workspace.id, listId, tmdbId);
  refresh();
});
