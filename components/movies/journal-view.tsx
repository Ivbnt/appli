"use client";

import { Heart, NotebookPen, Repeat, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { useMembers, useShell } from "@/components/layout/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button-variants";
import { useConfirm } from "@/components/ui/confirm";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented } from "@/components/ui/segmented";
import { formatDay } from "@/lib/dates";
import { deleteLogAction } from "@/server/actions/movies";
import type { JournalStats, LogEntry } from "@/server/services/movie-journal";
import { MoviePoster } from "./movie-poster";
import { Stars } from "./stars";

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-surface px-4 py-3.5">
      <p className="text-xs text-muted">{label}</p>
      <p className="tabular mt-1 truncate text-xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

const monthLabel = (day: string) => {
  const label = formatDay(`${day.slice(0, 7)}-01`, "monthYear");
  return label.charAt(0).toUpperCase() + label.slice(1);
};

export function JournalView({ logs, stats }: { logs: LogEntry[]; stats: JournalStats }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { user } = useShell();
  const members = useMembers();
  const [who, setWho] = React.useState<string>("all");

  const visible = who === "all" ? logs : logs.filter((l) => l.userId === who);
  const months = React.useMemo(() => {
    const groups = new Map<string, LogEntry[]>();
    for (const log of visible) {
      const key = log.watchedOn.slice(0, 7);
      groups.set(key, [...(groups.get(key) ?? []), log]);
    }
    return [...groups.entries()];
  }, [visible]);

  const remove = async (log: LogEntry) => {
    if (!(await confirm({ title: "Supprimer cette entrée ?", description: `« ${log.title} », vu le ${formatDay(log.watchedOn, "long")}.`, confirmLabel: "Supprimer", destructive: true })))
      return;
    const result = await deleteLogAction({ id: log.id });
    if (!result.ok) return void toast.error(result.error);
    router.refresh();
  };

  return (
    <>
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Visionnages" value={stats.total} />
        <Stat label="Cette année" value={stats.thisYear} />
        <Stat label="Heures de films" value={`${stats.hours} h`} />
        <Stat label="Coups de cœur" value={stats.liked} />
      </div>

      {logs.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title="Votre journal est vide"
          description="Ouvrez la fiche d'un film et cliquez sur « J'ai vu ce film » pour garder une trace de chaque séance, avec votre note."
          action={
            <Link href="/movies/explore" className={buttonVariants()}>
              Explorer les films
            </Link>
          }
        />
      ) : (
        <>
          {members.length > 1 && (
            <Segmented
              label="Membre"
              className="mb-6"
              value={who}
              onChange={setWho}
              options={[{ value: "all", label: "Tous les deux" }, ...members.map((m) => ({ value: m.id, label: m.id === user.id ? "Moi" : m.name.split(" ")[0]! }))]}
            />
          )}
          <div className="flex flex-col gap-8">
            {months.map(([month, entries]) => (
              <section key={month}>
                <h3 className="mb-2 text-sm font-semibold text-muted">{monthLabel(month)}</h3>
                <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
                  {entries.map((log) => {
                    const member = members.find((m) => m.id === log.userId);
                    const href = log.externalId ? `/movies/film/${log.externalId}` : `/movies?movie=${log.movieId}`;
                    return (
                      <li key={log.id} className="flex items-center gap-3 px-3 py-2.5 sm:gap-4 sm:px-4">
                        <span className="tabular w-7 shrink-0 text-center text-lg font-semibold text-subtle">{log.watchedOn.slice(8, 10)}</span>
                        <Link href={href} className="shrink-0">
                          <MoviePoster url={log.posterUrl} title={log.title} className="w-10 rounded-md" />
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link href={href} className="block truncate text-sm font-medium hover:underline">
                            {log.title} <span className="font-normal text-muted">{log.year}</span>
                          </Link>
                          <p className="mt-0.5 flex items-center gap-2">
                            <Stars value={log.rating} size="xs" />
                            {log.liked && <Heart className="size-3 fill-rose-500 text-rose-500" aria-label="Coup de cœur" />}
                            {log.rewatch && <Repeat className="size-3 text-muted" aria-label="Revisionnage" />}
                          </p>
                          {log.review && <p className="mt-1 line-clamp-2 text-xs text-muted">{log.review}</p>}
                        </div>
                        {member && <Avatar name={member.name} src={member.avatarUrl} size="xs" />}
                        {log.userId === user.id && (
                          <button type="button" onClick={() => remove(log)} aria-label="Supprimer cette entrée" className="text-subtle hover:text-danger">
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}
