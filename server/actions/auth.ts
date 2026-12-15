"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/lib/action-result";
import { changePasswordSchema, loginSchema, setupPasswordSchema } from "@/lib/validation/auth";
import { requireUser } from "../auth/guards";
import { dummyHash, hashPassword, verifyPassword } from "../auth/password";
import { formatRetryAfter, rateLimit, resetRateLimit } from "../auth/rate-limit";
import { getClientIp, getUserAgent, safeRedirectPath } from "../auth/request";
import { clearSessionCookie, createSession, getCurrentSession, invalidateSession, invalidateUserSessions, setSessionCookie } from "../auth/session";
import { db, sql } from "../db";
import { fieldErrorsFrom } from "../safe-action";
import { ensureAccountsOnce, isConfiguredEmail } from "../services/accounts";

const GENERIC_ERROR = "Adresse e-mail ou mot de passe incorrect.";

/** Limites anti force brute : par IP, et globale (indépendante de l'IP). */
async function checkLoginLimits(): Promise<{ ip: string; error?: string }> {
  const ip = await getClientIp();
  const limit = await rateLimit(`login:ip:${ip}`, 10, 15 * 60);
  if (!limit.allowed) return { ip, error: `Trop de tentatives. Réessayez dans ${formatRetryAfter(limit.retryAfterSeconds)}.` };
  const global = await rateLimit("login:global", 60, 60 * 60);
  if (!global.allowed) return { ip, error: `Trop de tentatives. Réessayez dans ${formatRetryAfter(global.retryAfterSeconds)}.` };
  return { ip };
}

async function startSession(userId: string, ip: string, next: string | undefined): Promise<never> {
  await resetRateLimit(`login:ip:${ip}`);
  const { token, expiresAt } = await createSession(userId, { userAgent: await getUserAgent(), ipAddress: ip });
  await setSessionCookie(token, expiresAt);
  redirect(safeRedirectPath(next, "/"));
}

/**
 * Connexion avec l'une des adresses de ACCOUNTS et son mot de passe personnel.
 * Première connexion d'une adresse (aucun mot de passe encore) : on lui demande d'en choisir un.
 */
export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (formData.get("mode") === "setup") return setupPassword(formData);

  const values = { email: String(formData.get("email") ?? "") };
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Vérifiez les champs indiqués.", fieldErrors: fieldErrorsFrom(parsed.error), values };

  const { ip, error } = await checkLoginLimits();
  if (error) return { error, values };

  await ensureAccountsOnce();
  const user = isConfiguredEmail(parsed.data.email)
    ? await db.maybe<{ id: string; passwordHash: string | null }>(sql`SELECT id, password_hash FROM users WHERE email = ${parsed.data.email}`)
    : null;

  if (user && !user.passwordHash) {
    return {
      message: "Première connexion : choisissez votre mot de passe. Il ne pourra être défini qu'une seule fois.",
      values: { email: parsed.data.email, mode: "setup" },
    };
  }
  // Vérification toujours effectuée (empreinte factice si besoin) : même temps de réponse.
  const ok = await verifyPassword(parsed.data.password, user?.passwordHash ?? (await dummyHash()));
  if (!user || !ok) return { error: GENERIC_ERROR, values };

  return startSession(user.id, ip, parsed.data.next);
}

/** Choix du mot de passe à la première connexion : possible une seule fois par adresse. */
async function setupPassword(formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? ""), mode: "setup" };
  const parsed = setupPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Vérifiez les champs indiqués.", fieldErrors: fieldErrorsFrom(parsed.error), values };

  const { ip, error } = await checkLoginLimits();
  if (error) return { error, values };

  await ensureAccountsOnce();
  if (!isConfiguredEmail(parsed.data.email)) return { error: GENERIC_ERROR, values: { email: values.email } };

  const hash = await hashPassword(parsed.data.password);
  // Atomique : seule la première définition passe (WHERE password_hash IS NULL).
  const user = await db.maybe<{ id: string }>(sql`
    UPDATE users SET password_hash = ${hash}, password_set_at = now()
    WHERE email = ${parsed.data.email} AND password_hash IS NULL
    RETURNING id`);
  if (!user) return { error: "Ce compte a déjà un mot de passe : connectez-vous avec celui-ci.", values: { email: values.email } };

  return startSession(user.id, ip, parsed.data.next);
}

/** Changement de mot de passe depuis les paramètres : déconnecte les autres appareils. */
export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireUser();
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Vérifiez les champs indiqués.", fieldErrors: fieldErrorsFrom(parsed.error) };

  const limit = await rateLimit(`password-change:${session.user.id}`, 5, 15 * 60);
  if (!limit.allowed) return { error: `Trop de tentatives. Réessayez dans ${formatRetryAfter(limit.retryAfterSeconds)}.` };

  const row = await db.one<{ passwordHash: string | null }>(sql`SELECT password_hash FROM users WHERE id = ${session.user.id}`);
  if (!row.passwordHash || !(await verifyPassword(parsed.data.current, row.passwordHash))) {
    return { error: "Mot de passe actuel incorrect.", fieldErrors: { current: ["Mot de passe actuel incorrect."] } };
  }
  await db.exec(sql`UPDATE users SET password_hash = ${await hashPassword(parsed.data.password)}, password_set_at = now() WHERE id = ${session.user.id}`);
  await invalidateUserSessions(session.user.id, { except: session.id });
  return { ok: true, message: "Mot de passe modifié. Vos autres appareils ont été déconnectés." };
}

export async function logoutAction(): Promise<void> {
  const session = await getCurrentSession();
  if (session) await invalidateSession(session.id);
  await clearSessionCookie();
  redirect("/login");
}
