import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListDetail } from "@/components/movies/list-detail";
import { requireWorkspace } from "@/server/auth/guards";
import { integrations } from "@/server/env";
import { getMovieList, statusByTmdb } from "@/server/services/movie-journal";

export const metadata: Metadata = { title: "Liste de films" };

export default async function ListPage({ params }: PageProps<"/movies/lists/[id]">) {
  const ctx = await requireWorkspace();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [list, statuses] = await Promise.all([getMovieList(ctx.workspace.id, id), statusByTmdb(ctx.workspace.id)]);
  if (!list) notFound();
  return (
    <>
      <Link href="/movies/lists" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> Listes
      </Link>
      <ListDetail list={list} statuses={statuses} apiAvailable={integrations.movies()} />
    </>
  );
}
