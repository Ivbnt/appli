"use client";

import { Heart } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { todayISO } from "@/lib/dates";
import { useOnChange } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { logMovieAction } from "@/server/actions/movies";
import type { Movie } from "@/server/services/movies";
import { StarInput } from "./stars";

/** « J'ai vu ce film » : date, note en étoiles, ♥, revisionnage et critique → journal. */
export function LogMovie({
  open,
  onOpenChange,
  target,
  title,
  alreadyWatched,
  initialRating,
  initialLiked,
  onLogged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: { tmdbId: string } | { movieId: string };
  title: string;
  alreadyWatched: boolean;
  initialRating: number | null;
  initialLiked: boolean;
  onLogged?: (movie: Movie) => void;
}) {
  const [watchedOn, setWatchedOn] = React.useState<string | null>(todayISO());
  const [rating, setRating] = React.useState<number | null>(initialRating);
  const [liked, setLiked] = React.useState(initialLiked);
  const [rewatch, setRewatch] = React.useState(alreadyWatched);
  const [review, setReview] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  useOnChange(open, (isOpen) => {
    if (!isOpen) return;
    setWatchedOn(todayISO());
    setRating(initialRating);
    setLiked(initialLiked);
    setRewatch(alreadyWatched);
    setReview("");
  });

  const submit = () =>
    startTransition(async () => {
      const result = await logMovieAction({ ...target, watchedOn: watchedOn ?? todayISO(), rating, liked, rewatch, review: review || null });
      if (!result.ok) return void toast.error(result.error);
      toast.success("Ajouté à votre journal");
      onLogged?.(result.data);
      onOpenChange(false);
    });

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Ajouter au journal"
      description={title}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button onClick={submit} loading={pending}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div>
          <span className="mb-1.5 block text-xs text-muted">Vu le</span>
          <DatePicker value={watchedOn} onChange={setWatchedOn} clearable={false} />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="mb-1.5 block text-xs text-muted">Note</span>
            <StarInput value={rating} onChange={setRating} />
          </div>
          <button
            type="button"
            aria-pressed={liked}
            onClick={() => setLiked((v) => !v)}
            className={cn(
              "flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
              liked ? "border-rose-500/40 bg-rose-500/10 text-rose-500" : "border-border text-muted hover:text-foreground",
            )}
          >
            <Heart className={cn("size-4", liked && "fill-current")} /> {liked ? "Coup de cœur" : "J'aime"}
          </button>
        </div>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Je l&apos;avais déjà vu (revisionnage)</span>
          <Switch checked={rewatch} onCheckedChange={setRewatch} />
        </label>
        <div>
          <span className="mb-1.5 block text-xs text-muted">Critique (facultatif)</span>
          <Textarea value={review} onChange={(e) => setReview(e.target.value)} rows={4} maxLength={5000} placeholder="Qu'en avez-vous pensé ?" />
        </div>
      </div>
    </Modal>
  );
}
