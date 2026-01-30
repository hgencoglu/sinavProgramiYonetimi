-- Add created_at timestamp to exams table
ALTER TABLE exams ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT now();
