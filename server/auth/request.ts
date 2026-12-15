import "server-only";
import { headers } from "next/headers";

/**
 * Adresse IP du client. Derrière un reverse proxy, on prend la DERNIÈRE valeur de
 * X-Forwarded-For (celle ajoutée par notre proxy) : les premières sont fournies par le
 * client et peuvent être falsifiées pour contourner le rate limiting.
 */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  const last = forwarded?.split(",").map((part) => part.trim()).filter(Boolean).at(-1);
  return (last ?? h.get("x-real-ip") ?? "unknown").slice(0, 64);
}

export async function getUserAgent(): Promise<string | null> {
  const h = await headers();
  return h.get("user-agent")?.slice(0, 300) ?? null;
}

/**
 * N'accepte que des chemins relatifs internes pour les redirections post-connexion
 * (évite les open redirects du type `//evil.com` ou `https://evil.com`).
 */
export function safeRedirectPath(value: unknown, fallback = "/"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  // Tout caractère de contrôle est refusé : les navigateurs suppriment tabulations et retours
  // à la ligne des URL, ce qui transformerait « /\t/evil.com » en « //evil.com ».
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}
