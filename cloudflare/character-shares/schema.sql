CREATE TABLE IF NOT EXISTS character_shares (
  id TEXT PRIMARY KEY,
  edit_key_hash TEXT NOT NULL,
  snapshot BLOB NOT NULL
) WITHOUT ROWID;
