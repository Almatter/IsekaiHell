ALTER TABLE character_shares ADD COLUMN registry_profile TEXT;
ALTER TABLE character_shares ADD COLUMN updated_at INTEGER;
CREATE INDEX character_registry_recent ON character_shares(updated_at DESC, id) WHERE registry_profile IS NOT NULL;
