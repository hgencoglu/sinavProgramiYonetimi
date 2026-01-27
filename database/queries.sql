-- Departments
SELECT * FROM departments ORDER BY name;
SELECT * FROM departments WHERE id = $1;
INSERT INTO departments (name) VALUES ($1) RETURNING *;
UPDATE departments SET name = $2 WHERE id = $1 RETURNING *;
DELETE FROM departments WHERE id = $1;

-- Instructors
SELECT * FROM instructors ORDER BY last_name, first_name;
SELECT * FROM instructors WHERE id = $1;
INSERT INTO instructors (first_name, last_name, email, phone, department_id)
VALUES ($1, $2, $3, $4, $5)
RETURNING *;
UPDATE instructors
SET first_name = $2,
    last_name = $3,
    email = $4,
    phone = $5,
    department_id = $6
WHERE id = $1
RETURNING *;
DELETE FROM instructors WHERE id = $1;

-- Rooms
SELECT * FROM rooms ORDER BY name;
SELECT * FROM rooms WHERE id = $1;
INSERT INTO rooms (name, capacity, location, room_type) VALUES ($1, $2, $3, $4) RETURNING *;
UPDATE rooms SET name = $2, capacity = $3, location = $4, room_type = $5 WHERE id = $1 RETURNING *;
DELETE FROM rooms WHERE id = $1;

-- Courses
SELECT
  courses.*,
  departments.name AS department_name,
  instructors.first_name AS instructor_first_name,
  instructors.last_name AS instructor_last_name
FROM courses
JOIN departments ON departments.id = courses.department_id
LEFT JOIN instructors ON instructors.id = courses.instructor_id
ORDER BY courses.code;

SELECT * FROM courses WHERE id = $1;

INSERT INTO courses (code, name, term, department_id, instructor_id)
VALUES ($1, $2, $3, $4, $5)
RETURNING *;

UPDATE courses
SET code = $2,
    name = $3,
    term = $4,
    department_id = $5,
    instructor_id = $6
WHERE id = $1
RETURNING *;

DELETE FROM courses WHERE id = $1;

-- Course-Departments (many-to-many)
SELECT * FROM course_departments WHERE course_id = $1;
INSERT INTO course_departments (course_id, department_id) VALUES ($1, $2) ON CONFLICT DO NOTHING;
DELETE FROM course_departments WHERE course_id = $1;

-- Exam settings
SELECT * FROM exam_settings ORDER BY course_id;
SELECT * FROM exam_settings WHERE course_id = $1;
INSERT INTO exam_settings (course_id, duration_minutes, required_room_type, student_count)
VALUES ($1, $2, $3, $4)
ON CONFLICT (course_id) DO UPDATE SET
  duration_minutes = EXCLUDED.duration_minutes,
  required_room_type = EXCLUDED.required_room_type,
  student_count = EXCLUDED.student_count
RETURNING *;

-- Exam slots
SELECT * FROM exam_slots ORDER BY day_of_week, start_time;
SELECT * FROM exam_slots WHERE id = $1;
INSERT INTO exam_slots (day_of_week, start_time, end_time) VALUES ($1, $2, $3) RETURNING *;
UPDATE exam_slots SET day_of_week = $2, start_time = $3, end_time = $4 WHERE id = $1 RETURNING *;
DELETE FROM exam_slots WHERE id = $1;

-- Exams (schedule)
SELECT
  exams.id,
  courses.code AS course_code,
  courses.name AS course_name,
  rooms.name AS room_name,
  exam_slots.day_of_week,
  exam_slots.start_time,
  exam_slots.end_time,
  exams.allocated_count
FROM exams
JOIN courses ON courses.id = exams.course_id
JOIN rooms ON rooms.id = exams.room_id
JOIN exam_slots ON exam_slots.id = exams.slot_id
ORDER BY exam_slots.day_of_week, exam_slots.start_time, rooms.name;

SELECT * FROM exams WHERE id = $1;

INSERT INTO exams (course_id, slot_id, room_id, allocated_count)
VALUES ($1, $2, $3, $4)
RETURNING *;

UPDATE exams
SET course_id = $2,
    slot_id = $3,
    room_id = $4,
    allocated_count = $5
WHERE id = $1
RETURNING *;

DELETE FROM exams WHERE id = $1;

-- Local users (admin)
SELECT id, username, role, is_active, created_at
FROM local_users
ORDER BY created_at DESC;

SELECT id, username, role, is_active, created_at
FROM local_users
WHERE id = $1;

INSERT INTO local_users (username, password_hash, role)
VALUES ($1, crypt($2, gen_salt('bf')), $3)
RETURNING id, username, role, is_active, created_at;

UPDATE local_users
SET password_hash = crypt($2, gen_salt('bf')),
    role = $3,
    is_active = $4
WHERE id = $1
RETURNING id, username, role, is_active, created_at;

DELETE FROM local_users WHERE id = $1;

SELECT id, username, role, is_active, created_at
FROM local_users
WHERE username = $1
  AND is_active = true
  AND password_hash = crypt($2, password_hash)
LIMIT 1;
