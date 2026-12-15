import { describe, expect, it } from "vitest";
import { setupPasswordSchema } from "@/lib/validation/auth";
import { hashPassword, verifyPassword } from "@/server/auth/password";

describe("mots de passe", () => {
  it("vérifie le bon mot de passe et refuse les autres", async () => {
    const hash = await hashPassword("une phrase assez longue");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(hash).not.toContain("une phrase");
    expect(await verifyPassword("une phrase assez longue", hash)).toBe(true);
    expect(await verifyPassword("une phrase assez longuE", hash)).toBe(false);
    expect(await verifyPassword("", hash)).toBe(false);
  });

  it("sale chaque empreinte différemment", async () => {
    expect(await hashPassword("même mot de passe")).not.toBe(await hashPassword("même mot de passe"));
  });

  it("refuse une empreinte mal formée", async () => {
    expect(await verifyPassword("x", "n'importe quoi")).toBe(false);
    expect(await verifyPassword("x", "bcrypt$1$2$3$aa$bb")).toBe(false);
  });

  it("exige 10 caractères et une confirmation identique", () => {
    const base = { email: "alice@exemple.fr" };
    expect(setupPasswordSchema.safeParse({ ...base, password: "court", confirm: "court" }).success).toBe(false);
    expect(setupPasswordSchema.safeParse({ ...base, password: "assez long ici", confirm: "autre chose ici" }).success).toBe(false);
    expect(setupPasswordSchema.safeParse({ ...base, password: "assez long ici", confirm: "assez long ici" }).success).toBe(true);
  });
});
