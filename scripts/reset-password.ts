/**
 * Mot de passe oublié : efface le mot de passe d'un compte et ferme ses sessions.
 * À la prochaine connexion, la personne choisit un nouveau mot de passe.
 *
 * Usage (Docker) : docker compose run --rm migrate node dist/reset-password.mjs adresse@exemple.fr
 */
import pg from "pg";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+$/.test(email)) {
    console.error("Usage : node dist/reset-password.mjs adresse@exemple.fr");
    process.exit(1);
  }
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string }>(
      "UPDATE users SET password_hash = NULL, password_set_at = NULL WHERE email = $1 RETURNING id",
      [email],
    );
    if (rows.length === 0) {
      await client.query("ROLLBACK");
      console.error(`Aucun compte pour ${email}.`);
      process.exit(1);
    }
    await client.query("DELETE FROM sessions WHERE user_id = $1", [rows[0]!.id]);
    await client.query("COMMIT");
    console.log(`Mot de passe effacé pour ${email} : il sera redemandé à la prochaine connexion.`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
