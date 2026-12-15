-- ─────────────────────────────────────────────────────────────
-- Mot de passe personnel
--
-- Fin du mot de passe commun APP_PASSWORD : chaque adresse de ACCOUNTS choisit son
-- mot de passe à sa première connexion. Seule son empreinte scrypt est stockée.
-- ─────────────────────────────────────────────────────────────

ALTER TABLE users ADD COLUMN password_hash text;
ALTER TABLE users ADD COLUMN password_set_at timestamptz;

-- L'empreinte du mot de passe commun ne sert plus.
DELETE FROM app_settings WHERE key = 'password_fingerprint';
