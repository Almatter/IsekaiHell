ALTER TABLE character_grade_claims ADD COLUMN rp_key TEXT;
ALTER TABLE character_grade_claims ADD COLUMN rp_url TEXT;
ALTER TABLE character_grade_claims ADD COLUMN rp_title TEXT;
CREATE INDEX character_grade_claims_rp ON character_grade_claims(character_id, rp_key)
  WHERE rp_key IS NOT NULL;
