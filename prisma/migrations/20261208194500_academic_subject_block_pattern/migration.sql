-- Add explicit period split pattern (e.g. "2+2", "3+1", "4", "2+1+1", "1+1+1+1") to academic_subjects
ALTER TABLE "academic_subjects"
  ADD COLUMN IF NOT EXISTS "block_pattern" VARCHAR(32);
