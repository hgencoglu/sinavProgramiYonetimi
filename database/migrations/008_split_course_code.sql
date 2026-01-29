-- Split code column into department_short_code and course_code
-- First, add the new columns temporarily
ALTER TABLE courses ADD COLUMN department_short_code VARCHAR(20);
ALTER TABLE courses ADD COLUMN course_code VARCHAR(50);

-- Try to split existing code values (assuming format like "BİLM-101" or "BİLM 101")
-- This is a best-effort migration - you may need to manually adjust some values
UPDATE courses 
SET 
  department_short_code = SPLIT_PART(code, '-', 1),
  course_code = SPLIT_PART(code, '-', 2)
WHERE code LIKE '%-%';

-- For codes without dash, try space separator
UPDATE courses 
SET 
  department_short_code = SPLIT_PART(code, ' ', 1),
  course_code = SPLIT_PART(code, ' ', 2)
WHERE department_short_code IS NULL AND code LIKE '% %';

-- For remaining codes that couldn't be parsed, try to extract department code from first few characters
-- If code is like "YAM110", assume first 3-4 chars are department code
UPDATE courses 
SET 
  department_short_code = CASE 
    WHEN LENGTH(code) >= 4 THEN LEFT(code, 3)
    WHEN LENGTH(code) >= 3 THEN LEFT(code, 2)
    ELSE ''
  END,
  course_code = CASE 
    WHEN LENGTH(code) >= 4 THEN SUBSTRING(code FROM 4)
    WHEN LENGTH(code) >= 3 THEN SUBSTRING(code FROM 3)
    ELSE code
  END
WHERE department_short_code IS NULL;

-- For any remaining null values, use empty string as fallback
UPDATE courses 
SET 
  department_short_code = COALESCE(department_short_code, ''),
  course_code = COALESCE(course_code, code)
WHERE department_short_code IS NULL OR course_code IS NULL;

-- Make the new columns NOT NULL
ALTER TABLE courses ALTER COLUMN department_short_code SET NOT NULL;
ALTER TABLE courses ALTER COLUMN course_code SET NOT NULL;

-- Recreate table with correct column order (2nd and 3rd positions)
CREATE TABLE courses_new (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_short_code VARCHAR(20) NOT NULL,
  course_code VARCHAR(50) NOT NULL,
  name VARCHAR(200) NOT NULL,
  term SMALLINT NOT NULL CHECK (term BETWEEN 1 AND 8),
  instructor_id UUID REFERENCES instructors(id) ON DELETE SET NULL,
  UNIQUE (department_short_code, course_code)
);

-- Copy data
INSERT INTO courses_new (id, department_short_code, course_code, name, term, instructor_id)
SELECT id, department_short_code, course_code, name, term, instructor_id
FROM courses;

-- Drop old table and rename new one
DROP TABLE courses CASCADE;
ALTER TABLE courses_new RENAME TO courses;

-- Recreate foreign key constraints
ALTER TABLE course_departments 
  ADD CONSTRAINT course_departments_course_id_fkey 
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;

ALTER TABLE exam_settings 
  ADD CONSTRAINT exam_settings_course_id_fkey 
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;

ALTER TABLE exams 
  ADD CONSTRAINT exams_course_id_fkey 
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;
