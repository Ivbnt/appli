import type { Metadata } from "next";
import { Suspense } from "react";
import { ListsView } from "@/components/movies/lists-view";
import { requireWorkspace } from "@/server/auth/guards";
import { listMovieLists } from "@/server/services/movie-journal";

export const metadata: Metadata = { title: "Listes de films" };

export default async function ListsPage() {
  const ctx = await requireWorkspace();
  const lists = await listMovieLists(ctx.workspace.id);
  return (
    <Suspense>
      <ListsView lists={lists} />
    </Suspense>
  );
}
