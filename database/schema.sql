CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL UNIQUE,
  short_name VARCHAR(20)
);

CREATE TABLE instructors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(50),
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT
);

CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  capacity INTEGER NOT NULL,
  exam_capacity INTEGER NOT NULL DEFAULT FLOOR(capacity * 0.9),
  location VARCHAR(150),
  room_type VARCHAR(50) NOT NULL DEFAULT 'Derslik'
);

CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_short_code VARCHAR(20) NOT NULL,
  course_code VARCHAR(50) NOT NULL,
  name VARCHAR(200) NOT NULL,
  term SMALLINT NOT NULL CHECK (term BETWEEN 1 AND 8),
  instructor_id UUID REFERENCES instructors(id) ON DELETE SET NULL,
  UNIQUE (department_short_code, course_code)
);

CREATE TABLE exam_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL UNIQUE REFERENCES courses(id) ON DELETE CASCADE,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  required_room_type VARCHAR(50),
  student_count INTEGER NOT NULL DEFAULT 0 CHECK (student_count >= 0)
);

CREATE TABLE course_departments (
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  PRIMARY KEY (course_id, department_id)
);

CREATE TABLE exam_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL
);

CREATE TABLE exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  slot_id UUID NOT NULL REFERENCES exam_slots(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  session_id UUID,
  allocated_count INTEGER NOT NULL CHECK (allocated_count > 0),
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  UNIQUE (room_id, slot_id)
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ldap_uid VARCHAR(150) NOT NULL UNIQUE,
  display_name VARCHAR(200) NOT NULL,
  email VARCHAR(200),
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE local_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(250) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'admin',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

INSERT INTO departments (name)
VALUES
  ('Bilgisayar Mühendisliği'),
  ('Elektrik-Elektronik Mühendisliği'),
  ('Endüstri Mühendisliği'),
  ('Gıda Mühendisliği'),
  ('İç Mimarlık'),
  ('Mimarlık'),
  ('Moleküler Biyoloji ve Genetik'),
  ('Yazılım Mühendisliği');

INSERT INTO local_users (username, password_hash, role)
VALUES (
  'admin',
  crypt('admin123', gen_salt('bf')),
  'admin'
);

-- Hafta ici 09:00-18:00 arasi 1 saatlik slotlar (Pazartesi=1, Cuma=5)
INSERT INTO exam_slots (day_of_week, start_time, end_time)
VALUES
  (1, '09:00', '10:00'),
  (1, '10:00', '11:00'),
  (1, '11:00', '12:00'),
  (1, '12:00', '13:00'),
  (1, '13:00', '14:00'),
  (1, '14:00', '15:00'),
  (1, '15:00', '16:00'),
  (1, '16:00', '17:00'),
  (1, '17:00', '18:00'),
  (2, '09:00', '10:00'),
  (2, '10:00', '11:00'),
  (2, '11:00', '12:00'),
  (2, '12:00', '13:00'),
  (2, '13:00', '14:00'),
  (2, '14:00', '15:00'),
  (2, '15:00', '16:00'),
  (2, '16:00', '17:00'),
  (2, '17:00', '18:00'),
  (3, '09:00', '10:00'),
  (3, '10:00', '11:00'),
  (3, '11:00', '12:00'),
  (3, '12:00', '13:00'),
  (3, '13:00', '14:00'),
  (3, '14:00', '15:00'),
  (3, '15:00', '16:00'),
  (3, '16:00', '17:00'),
  (3, '17:00', '18:00'),
  (4, '09:00', '10:00'),
  (4, '10:00', '11:00'),
  (4, '11:00', '12:00'),
  (4, '12:00', '13:00'),
  (4, '13:00', '14:00'),
  (4, '14:00', '15:00'),
  (4, '15:00', '16:00'),
  (4, '16:00', '17:00'),
  (4, '17:00', '18:00'),
  (5, '09:00', '10:00'),
  (5, '10:00', '11:00'),
  (5, '11:00', '12:00'),
  (5, '12:00', '13:00'),
  (5, '13:00', '14:00'),
  (5, '14:00', '15:00'),
  (5, '15:00', '16:00'),
  (5, '16:00', '17:00'),
  (5, '17:00', '18:00'),
  (6, '09:00', '10:00'),
  (6, '10:00', '11:00'),
  (6, '11:00', '12:00'),
  (6, '12:00', '13:00'),
  (6, '13:00', '14:00'),
  (6, '14:00', '15:00'),
  (6, '15:00', '16:00'),
  (6, '16:00', '17:00'),
  (6, '17:00', '18:00'),
  (7, '09:00', '10:00'),
  (7, '10:00', '11:00'),
  (7, '11:00', '12:00'),
  (7, '12:00', '13:00'),
  (7, '13:00', '14:00'),
  (7, '14:00', '15:00'),
  (7, '15:00', '16:00'),
  (7, '16:00', '17:00'),
  (7, '17:00', '18:00');
