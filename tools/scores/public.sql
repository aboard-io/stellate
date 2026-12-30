-- The public copy of the score library: only what the site may list. cp scores.sqlite public.sqlite; sqlite3 public.sqlite < this
PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;
CREATE TEMP TABLE keep AS SELECT rowid AS r, id FROM scores WHERE status='ok' AND hidden=0 AND duplicate_of IS NULL AND licence_conflict=0 AND living=0;
CREATE UNIQUE INDEX temp.k1 ON keep(r); CREATE UNIQUE INDEX temp.k2 ON keep(id);
SELECT count(*) FROM keep;
-- Older source libraries can still contain private data in search indexes.
DROP TABLE IF EXISTS scores_fts;
DROP TABLE IF EXISTS scores_tune_fts;
DROP TABLE IF EXISTS score_hits;
DROP TABLE IF EXISTS score_people;
DELETE FROM score_spl WHERE id NOT IN (SELECT id FROM keep);
DELETE FROM scores WHERE rowid NOT IN (SELECT r FROM keep);
DELETE FROM meta WHERE key='summary';
VACUUM;
