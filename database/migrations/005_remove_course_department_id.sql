INSERT INTO course_departments (course_id, department_id)
SELECT id, department_id
FROM courses
WHERE department_id IS NOT NULL
ON CONFLICT DO NOTHING;

ALTER TABLE courses DROP COLUMN IF EXISTS department_id;
