INSERT INTO teachers (full_name, phone, email, bio, is_active)
VALUES ('Lý Thu Trang', '0912000004', 'trang.lt@trungtam.local', 'Giáo viên tiếng Trung', TRUE);
INSERT INTO teacher_languages (teacher_id, language_id)
SELECT t.id, l.id FROM teachers t, languages l
WHERE t.email = 'trang.lt@trungtam.local' AND l.code = 'ZH';
UPDATE classes SET teacher_id = (SELECT id FROM teachers WHERE email = 'trang.lt@trungtam.local')
WHERE code = 'HSK2-T246-18';
