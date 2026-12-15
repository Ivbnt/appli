"use client";

import { ListVideo, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useSearchParamIntent } from "@/lib/hooks";
import type { MovieListSummary } from "@/server/services/movie-journal";
import { ListEditor } from "./list-editor";

function Collage({ posters }: { posters: (string | null)[] }) {
  return (
    <div className="relative flex h-36 items-end overflow-hidden rounded-xl bg-surface-muted ring-1 ring-border">
      {Array.from({ length: 4 }, (_, i) => (
        <div
          key={i}
          className="aspect-[2/3] h-full shrink-0 overflow-hidden rounded-md bg-surface ring-1 ring-black/10 shadow-md"
          style={{ marginLeft: i === 0 ? 0 : "-12%", zIndex: 4 - i }}
        >
          {posters[i] && (
            // eslint-disable-next-line @next/next/no-img-element -- affiche TMDB
            <img src={posters[i]!} alt="" loading="lazy" className="size-full object-cover" />
          )}
        </div>
      ))}
    </div>
  );
}

export function ListsView({ lists }: { lists: MovieListSummary[] }) {
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);
  useSearchParamIntent(["new"], () => setCreating(true));

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{lists.length > 0 ? `${lists.length} liste${lists.length > 1 ? "s" : ""}` : ""}</p>
        <Button onClick={() => setCreating(true)}>
          <Plus /> Nouvelle liste
        </Button>
      </div>
      {lists.length === 0 ? (
        <EmptyState
          icon={ListVideo}
          title="Aucune liste pour le moment"
          description="Rassemblez vos films par thème : « Films de Noël », « Nos classiques », « Top 10 à deux »…"
          action={
            <Button onClick={() => setCreating(true)}>
              <Plus /> Créer une liste
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((list) => (
            <li key={list.id}>
              <Link href={`/movies/lists/${list.id}`} className="group block outline-none">
                <div className="transition-transform duration-300 group-hover:-translate-y-1">
                  <Collage posters={list.posters} />
                </div>
                <p className="mt-3 truncate font-medium group-hover:underline">{list.name}</p>
                <p className="text-xs text-muted">
                  {list.count} film{list.count > 1 ? "s" : ""}
                  {list.description ? ` · ${list.description}` : ""}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ListEditor open={creating} onOpenChange={setCreating} onSaved={(id) => router.push(`/movies/lists/${id}`)} />
    </>
  );
}
