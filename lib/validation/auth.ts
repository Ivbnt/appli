import { z } from "zod";
import { emailSchema, nameSchema } from "./common";

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Mot de passe requis.").max(200),
  next: z.string().max(500).optional(),
});

/** Mot de passe choisi par l'utilisateur : long plutôt que compliqué. */
export const newPasswordSchema = z
  .string()
  .min(10, "10 caractères minimum (une phrase courte fait très bien l'affaire).")
  .max(200, "200 caractères maximum.");

export const setupPasswordSchema = z
  .object({
    email: emailSchema,
    password: newPasswordSchema,
    confirm: z.string().max(200),
    next: z.string().max(500).optional(),
  })
  .refine((value) => value.password === value.confirm, { path: ["confirm"], message: "Les deux mots de passe ne correspondent pas." });

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Mot de passe actuel requis.").max(200),
    password: newPasswordSchema,
    confirm: z.string().max(200),
  })
  .refine((value) => value.password === value.confirm, { path: ["confirm"], message: "Les deux mots de passe ne correspondent pas." });

export const profileSchema = z.object({ name: nameSchema });
