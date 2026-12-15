import type { Metadata } from "next";
import { JournalView } from "@/components/movies/journal-view";
import { requireWorkspace } from "@/server/auth/guards";
import { journalStats, listLogs } from "@/server/services/movie-journal";

export const metadata: Metadata = { title: "Journal de films" };

export default async function JournalPage() {
  const ctx = await requireWorkspace();
  const [logs, stats] = await Promise.all([listLogs(ctx.workspace.id), journalStats(ctx.workspace.id)]);
  return <JournalView logs={logs} stats={stats} />;
}
