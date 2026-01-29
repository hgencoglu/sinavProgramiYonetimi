ALTER TABLE exams
ADD COLUMN IF NOT EXISTS session_id UUID;

UPDATE exams
SET session_id = gen_random_uuid()
WHERE session_id IS NULL;

CREATE INDEX IF NOT EXISTS exams_session_id_idx ON exams(session_id);
