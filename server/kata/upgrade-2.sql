-- One-time upgrade for a database created before December 21, 2026 (before belts and logged
-- practice lived in the database). Run it once: `npm run db:upgrade:local` or `npm run db:upgrade:remote`.
-- Running it a second time stops at the first line with "duplicate column name", and changes nothing.

ALTER TABLE members ADD COLUMN belt TEXT NOT NULL DEFAULT '';

-- Progress used to be one block of JSON per member. It is replaced by kata_runs.
DROP TABLE IF EXISTS progress;

CREATE TABLE IF NOT EXISTS kata_runs (
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  form_id   TEXT    NOT NULL,
  day       TEXT    NOT NULL,
  count     INTEGER NOT NULL CHECK (count > 0),
  PRIMARY KEY (member_id, form_id, day)
);
CREATE INDEX IF NOT EXISTS kata_runs_member_day ON kata_runs(member_id, day);
