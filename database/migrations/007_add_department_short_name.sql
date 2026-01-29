-- Add short_name column to departments table
ALTER TABLE departments ADD COLUMN short_name VARCHAR(20);

-- Update existing departments with short names (you may need to adjust these)
UPDATE departments SET short_name = 'BIM' WHERE name = 'Bilgisayar Mühendisliği';
UPDATE departments SET short_name = 'EEM' WHERE name = 'Elektrik-Elektronik Mühendisliği';
UPDATE departments SET short_name = 'END' WHERE name = 'Endüstri Mühendisliği';
UPDATE departments SET short_name = 'GID' WHERE name = 'Gıda Mühendisliği';
UPDATE departments SET short_name = 'ICM' WHERE name = 'İç Mimarlık';
UPDATE departments SET short_name = 'MIM' WHERE name = 'Mimarlık';
UPDATE departments SET short_name = 'MBG' WHERE name = 'Moleküler Biyoloji ve Genetik';
UPDATE departments SET short_name = 'YAM' WHERE name = 'Yazılım Mühendisliği';
