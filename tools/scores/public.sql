-- The public copy of the score library: only what the site may list. cp scores.sqlite public.sqlite; sqlite3 public.sqlite < this
PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;
CREATE TEMP TABLE keep AS SELECT rowid AS r, id FROM scores WHERE status='ok' AND hidden=0 AND duplicate_of IS NULL AND licence_conflict=0 AND living=0;
CREATE UNIQUE INDEX temp.k1 ON keep(r); CREATE UNIQUE INDEX temp.k2 ON keep(id);
SELECT count(*) FROM keep;
DELETE FROM score_spl WHERE id NOT IN (SELECT id FROM keep);
DELETE FROM scores_fts WHERE rowid NOT IN (SELECT r FROM keep);
DELETE FROM scores_tune_fts WHERE rowid NOT IN (SELECT r FROM keep);
DELETE FROM score_hits WHERE rid NOT IN (SELECT r FROM keep);
DELETE FROM scores WHERE rowid NOT IN (SELECT r FROM keep);
DELETE FROM score_people WHERE public=0;
-- The full library's preferred version may itself be private.
WITH ranked AS MATERIALIZED (
  SELECT s.rowid AS rid, first_value(s.rowid) OVER w AS leader, row_number() OVER w AS pos
  FROM scores s JOIN score_hits h ON h.rid=s.rowid
  WINDOW w AS (PARTITION BY s.work ORDER BY h.pos)
)
UPDATE score_hits AS h SET leader=r.leader, pos=r.pos FROM ranked AS r WHERE h.rid=r.rid;
DELETE FROM meta WHERE key='summary';
INSERT INTO scores_fts(scores_fts) VALUES('optimize');
INSERT INTO scores_tune_fts(scores_tune_fts) VALUES('optimize');
VACUUM;
