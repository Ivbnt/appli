"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, FormSuccess } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { loginAction } from "@/server/actions/auth";
import { PasswordInput } from "./password-input";

/**
 * Connexion. À la première connexion d'une adresse, le formulaire devient
 * « Choisissez votre mot de passe » (avec confirmation).
 */
export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  const setup = state?.values?.mode === "setup";
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state?.error} />
      {setup && <FormSuccess message={state?.message} />}
      <input type="hidden" name="next" value={next ?? ""} />
      {setup && <input type="hidden" name="mode" value="setup" />}
      <Field label="Adresse e-mail" htmlFor="email" error={state?.fieldErrors?.email}>
        <Input
          key={setup ? "setup" : "login"}
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          defaultValue={state?.values?.email}
          readOnly={setup}
          required
          autoFocus={!setup}
        />
      </Field>
      <Field
        label={setup ? "Nouveau mot de passe" : "Mot de passe"}
        htmlFor="password"
        hint={setup ? "10 caractères minimum. Une courte phrase est idéale." : undefined}
        error={state?.fieldErrors?.password}
      >
        <PasswordInput key={setup ? "new" : "current"} id="password" name="password" autoComplete={setup ? "new-password" : "current-password"} required autoFocus={setup} />
      </Field>
      {setup && (
        <Field label="Confirmer le mot de passe" htmlFor="confirm" error={state?.fieldErrors?.confirm}>
          <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required />
        </Field>
      )}
      <Button type="submit" size="lg" loading={pending} className="mt-2">
        {setup ? "Créer mon mot de passe" : "Se connecter"}
      </Button>
    </form>
  );
}
