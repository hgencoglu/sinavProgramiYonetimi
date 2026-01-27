CREATE TABLE IF NOT EXISTS exam_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL UNIQUE REFERENCES courses(id) ON DELETE CASCADE,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  required_room_type VARCHAR(50),
  student_count INTEGER NOT NULL DEFAULT 0 CHECK (student_count >= 0)
);

INSERT INTO exam_settings (course_id, duration_minutes, required_room_type, student_count)
SELECT id, 60, NULL, COALESCE(student_count, 0)
FROM courses
ON CONFLICT (course_id) DO NOTHING;

ALTER TABLE courses DROP COLUMN IF EXISTS student_count;
