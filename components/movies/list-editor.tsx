"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useOnChange } from "@/lib/hooks";
import { createMovieListAction, updateMovieListAction } from "@/server/actions/movies";

/** Création ou modification d'une liste de films. */
export function ListEditor({
  open,
  onOpenChange,
  list,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  list?: { id: string; name: string; description: string | null };
  onSaved: (id: string) => void;
}) {
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [error, setError] = React.useState<string | undefined>();
  const [pending, startTransition] = React.useTransition();

  useOnChange(open, (isOpen) => {
    if (!isOpen) return;
    setName(list?.name ?? "");
    setDescription(list?.description ?? "");
    setError(undefined);
  });

  const submit = (event?: React.FormEvent) => {
    event?.preventDefault();
    startTransition(async () => {
      const input = { name, description: description || null };
      const result = list ? await updateMovieListAction({ id: list.id, ...input }) : await createMovieListAction(input);
      if (!result.ok) {
        setError(result.fieldErrors?.name?.[0]);
        return void toast.error(result.error);
      }
      onSaved(list ? list.id : (result.data as { id: string }).id);
      onOpenChange(false);
    });
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={list ? "Modifier la liste" : "Nouvelle liste"}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button onClick={() => submit()} loading={pending}>
            {list ? "Enregistrer" : "Créer la liste"}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Nom" htmlFor="list-name" error={error}>
          <Input id="list-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="Films de Noël, Top 10 à deux…" autoFocus />
        </Field>
        <Field label="Description" htmlFor="list-description" optional>
          <Textarea id="list-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} rows={3} />
        </Field>
      </form>
    </Modal>
  );
}
