-- Add exam_capacity column to rooms table
ALTER TABLE rooms ADD COLUMN exam_capacity INTEGER;

-- Set default exam_capacity to capacity * 0.9 (rounded down) for existing rooms
UPDATE rooms SET exam_capacity = FLOOR(capacity * 0.9) WHERE exam_capacity IS NULL;

-- Make exam_capacity NOT NULL with default
ALTER TABLE rooms ALTER COLUMN exam_capacity SET NOT NULL;
ALTER TABLE rooms ALTER COLUMN exam_capacity SET DEFAULT FLOOR(capacity * 0.9);
