ALTER TABLE courses
ADD COLUMN IF NOT EXISTS student_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE exams
DROP CONSTRAINT IF EXISTS exams_course_id_key;

ALTER TABLE exams
ADD COLUMN IF NOT EXISTS allocated_count INTEGER NOT NULL DEFAULT 1;

UPDATE exams
SET allocated_count = 1
WHERE allocated_count IS NULL;

ALTER TABLE exams
ADD CONSTRAINT exams_allocated_count_check CHECK (allocated_count > 0);
