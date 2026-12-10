ALTER TABLE character_shares ADD COLUMN revision TEXT NOT NULL DEFAULT '';

CREATE TABLE character_changes (
  seq INTEGER PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES character_shares(id) ON DELETE CASCADE,
  saved_at INTEGER NOT NULL,
  changes TEXT NOT NULL
);
CREATE INDEX character_changes_sheet ON character_changes(character_id, seq DESC);

CREATE TABLE character_grade_claims (
  character_id TEXT NOT NULL REFERENCES character_shares(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL,
  change_seq INTEGER NOT NULL REFERENCES character_changes(seq) ON DELETE CASCADE,
  graded_at INTEGER NOT NULL,
  PRIMARY KEY (character_id, message_id)
) WITHOUT ROWID;
CREATE UNIQUE INDEX character_grade_claims_change ON character_grade_claims(change_seq);
