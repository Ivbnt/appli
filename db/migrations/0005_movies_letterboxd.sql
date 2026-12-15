-- ─────────────────────────────────────────────────────────────
-- Films façon Letterboxd : journal de visionnage, coups de cœur et listes
-- ─────────────────────────────────────────────────────────────
-- Les notes restent sur 10 (movie_reviews) : 1 à 10 = ½ à 5 étoiles.

-- Clé composite pour rattacher le journal à un film du même espace.
ALTER TABLE movies ADD CONSTRAINT movies_workspace_id_id_key UNIQUE (workspace_id, id);

-- Journal : une entrée par visionnage (un film peut être revu).
CREATE TABLE movie_logs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  movie_id     uuid NOT NULL,
  user_id      uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  watched_on   date NOT NULL,
  rating       smallint CHECK (rating IS NULL OR rating BETWEEN 1 AND 10),
  liked        boolean NOT NULL DEFAULT false,
  rewatch      boolean NOT NULL DEFAULT false,
  review       text CHECK (review IS NULL OR char_length(review) <= 5000),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (workspace_id, movie_id) REFERENCES movies (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX movie_logs_workspace_idx ON movie_logs (workspace_id, watched_on DESC, created_at DESC);
CREATE INDEX movie_logs_movie_idx ON movie_logs (movie_id);
CREATE TRIGGER movie_logs_updated_at BEFORE UPDATE ON movie_logs FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Coups de cœur (♥) de chaque membre.
CREATE TABLE movie_likes (
  movie_id   uuid NOT NULL REFERENCES movies (id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (movie_id, user_id)
);

-- Listes personnalisées (« Films de Noël », « Top 10 à deux »…).
CREATE TABLE movie_lists (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  name          text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  description   text CHECK (description IS NULL OR char_length(description) <= 1000),
  created_by_id uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id)
);
CREATE INDEX movie_lists_workspace_idx ON movie_lists (workspace_id, updated_at DESC);
CREATE TRIGGER movie_lists_updated_at BEFORE UPDATE ON movie_lists FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Films d'une liste : instantané TMDB (un film peut être listé sans être « à regarder » ni « vu »).
CREATE TABLE movie_list_items (
  workspace_id uuid NOT NULL,
  list_id      uuid NOT NULL,
  tmdb_id      text NOT NULL CHECK (tmdb_id ~ '^[0-9]{1,10}$'),
  title        text NOT NULL,
  poster_url   text,
  year         integer,
  position     integer NOT NULL DEFAULT 0,
  added_by_id  uuid REFERENCES users (id) ON DELETE SET NULL,
  added_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (list_id, tmdb_id),
  FOREIGN KEY (workspace_id, list_id) REFERENCES movie_lists (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX movie_list_items_order_idx ON movie_list_items (list_id, position, added_at);

-- Reprise de l'historique : chaque film déjà « regardé » devient une entrée du journal.
INSERT INTO movie_logs (workspace_id, movie_id, user_id, watched_on, rating, review)
SELECT m.workspace_id, m.id, m.added_by_id, m.watched_at, r.rating, r.comment
FROM movies m
LEFT JOIN movie_reviews r ON r.movie_id = m.id AND r.user_id = m.added_by_id
WHERE m.status = 'watched' AND m.watched_at IS NOT NULL AND m.added_by_id IS NOT NULL;
