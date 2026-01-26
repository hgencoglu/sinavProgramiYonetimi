-- Migration: Add student_count column to courses table
-- Date: 2026-01-26
-- Description: Adds student_count column to track number of students enrolled in each course

ALTER TABLE courses 
ADD COLUMN IF NOT EXISTS student_count INTEGER DEFAULT 0;

-- Update existing records to have 0 if NULL
UPDATE courses 
SET student_count = 0 
WHERE student_count IS NULL;

-- Make column NOT NULL after setting defaults
ALTER TABLE courses 
ALTER COLUMN student_count SET NOT NULL,
ALTER COLUMN student_count SET DEFAULT 0;
