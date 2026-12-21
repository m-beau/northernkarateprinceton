-- Database for the curriculum sign-in at /kata/ (Cloudflare D1).
-- For a new, empty database: `npm run db:local` or `npm run db:remote`. Safe to run more than once.
-- A database made before belts and kata_runs existed needs upgrade-2.sql once instead.

-- One row per person who asked for access. An approved member stays approved until an
-- administrator revokes them: approval never expires.
CREATE TABLE IF NOT EXISTS members (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  email        TEXT    NOT NULL UNIQUE,            -- lower case
  name         TEXT    NOT NULL,
  status       TEXT    NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'approved', 'declined', 'revoked')),
  belt         TEXT    NOT NULL DEFAULT '',        -- set by the administrator only; '' = not set yet
  requested_at INTEGER NOT NULL,                   -- all times are Unix seconds
  decided_at   INTEGER,
  last_seen_at INTEGER
);

-- Emailed sign-in links. Only a hash is stored. A link works once, then its row is deleted.
CREATE TABLE IF NOT EXISTS login_tokens (
  token_hash TEXT    PRIMARY KEY,
  code_hash  TEXT,                                 -- the 6-digit code sent with the link, if any
  member_id  INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0            -- wrong codes tried
);
CREATE INDEX IF NOT EXISTS login_tokens_member ON login_tokens(member_id);

-- Signed-in browsers. The cookie holds a random id; only its hash is stored here.
CREATE TABLE IF NOT EXISTS sessions (
  id_hash    TEXT    PRIMARY KEY,
  member_id  INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  renewed_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_member ON sessions(member_id);

-- Logged practice: this member did this kata this many times on this day. Members log their own
-- runs, and the administrator can correct them. All-time counts, boards broken and the day streak
-- are all worked out from these rows.
CREATE TABLE IF NOT EXISTS kata_runs (
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  form_id   TEXT    NOT NULL,                      -- the kata's id in public/kata/data/curriculum.json
  day       TEXT    NOT NULL,                      -- YYYY-MM-DD, the member's own date
  count     INTEGER NOT NULL CHECK (count > 0),
  PRIMARY KEY (member_id, form_id, day)
);
CREATE INDEX IF NOT EXISTS kata_runs_member_day ON kata_runs(member_id, day);

-- Recent requests, used to slow down anyone hammering the sign-in form.
CREATE TABLE IF NOT EXISTS rate_events (
  key TEXT    NOT NULL,
  at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_events_key_at ON rate_events(key, at);
