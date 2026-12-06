CREATE TABLE users (
  tg_id       TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  username    TEXT,
  photo_url   TEXT,
  first_seen  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL
);

CREATE TABLE votes (
  user_id     TEXT NOT NULL REFERENCES users(tg_id),
  dish_id     TEXT NOT NULL,
  value       INTEGER NOT NULL CHECK (value IN (0, 1, 2)),
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, dish_id)
);

CREATE TABLE events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(tg_id),
  type        TEXT NOT NULL CHECK (type IN
                ('app_open','card_view','swipe','undo','finish','feed_view','share')),
  dish_id     TEXT,
  value       INTEGER CHECK (value IS NULL OR value IN (0, 1, 2)),
  ms_on_card  INTEGER,
  client_ts   INTEGER,
  created_at  INTEGER NOT NULL
);

CREATE INDEX idx_events_user ON events(user_id, created_at);
CREATE INDEX idx_votes_dish ON votes(dish_id);
