-- =====================================================================
-- V1_1__sample_data.sql  (CHỈ dùng cho môi trường dev / thử API)
-- Bộ nhỏ để thử 3 kịch bản: còn chỗ, lớp đủ sĩ số, lớp sắp đầy.
-- Bộ đủ 20 khóa / 30 lớp / 100 học viên làm ở tuần 10 (PI 4.2).
-- Tài khoản dev: admin@trungtam.local / Admin@123 ; staff@trungtam.local / Staff@123
-- =====================================================================

INSERT INTO languages (id, code, name) VALUES
 (1, 'EN', 'Tiếng Anh'),
 (2, 'KO', 'Tiếng Hàn'),
 (3, 'ZH', 'Tiếng Trung');

INSERT INTO programs (id, language_id, name, type) VALUES
 (1, 1, 'Tiếng Anh giao tiếp', 'COMMUNICATION'),
 (2, 2, 'Tiếng Hàn giao tiếp', 'COMMUNICATION'),
 (3, 3, 'Luyện thi HSK',       'EXAM_PREP'),
 (4, 3, 'Tiếng Trung doanh nghiệp', 'BUSINESS');

INSERT INTO levels (id, language_id, code, name, rank_order) VALUES
 (1, 1, 'A1',     'Sơ cấp A1',   1),
 (2, 1, 'A2',     'Sơ cấp A2',   2),
 (3, 1, 'B1',     'Trung cấp B1',3),
 (4, 2, 'TOPIK1', 'TOPIK I - Cấp 1', 1),
 (5, 2, 'TOPIK2', 'TOPIK I - Cấp 2', 2),
 (6, 3, 'HSK1',   'HSK 1', 1),
 (7, 3, 'HSK2',   'HSK 2', 2),
 (8, 3, 'HSK3',   'HSK 3', 3);

INSERT INTO courses (id, program_id, level_id, code, name, tuition_fee, total_sessions, session_minutes, description, is_active) VALUES
 (1, 3, 6, 'ZH-HSK1', 'Luyện thi HSK 1',            3500000, 24, 90, 'Dành cho người mới bắt đầu tiếng Trung', TRUE),
 (2, 3, 7, 'ZH-HSK2', 'Luyện thi HSK 2',            4000000, 24, 90, 'Yêu cầu đã học xong HSK 1', TRUE),
 (3, 2, 4, 'KO-GT1',  'Tiếng Hàn giao tiếp cấp 1',  3800000, 30, 90, 'Giao tiếp cơ bản, hướng tới TOPIK I', TRUE),
 (4, 1, 2, 'EN-GT-A2','Tiếng Anh giao tiếp A2',     3200000, 24, 90, 'Giao tiếp hằng ngày', TRUE),
 (5, 4, 8, 'ZH-BIZ3', 'Tiếng Trung doanh nghiệp',   5500000, 30, 120,'Khóa đang ẩn để thử BR-01', FALSE);

INSERT INTO teachers (id, full_name, phone, email, bio, is_active) VALUES
 (1, 'Nguyễn Thu Hà',   '0912000001', 'ha.nt@trungtam.local',   'Giáo viên tiếng Trung, 6 năm kinh nghiệm', TRUE),
 (2, 'Kim Min-ji',      '0912000002', 'minji.k@trungtam.local', 'Giáo viên bản ngữ tiếng Hàn', TRUE),
 (3, 'Trần Minh Đức',   '0912000003', 'duc.tm@trungtam.local',  'Giáo viên tiếng Anh, IELTS 8.0', TRUE);

INSERT INTO teacher_languages (teacher_id, language_id) VALUES (1, 3), (2, 2), (3, 1);

-- start_date tính theo ngày chạy script để dữ liệu không bị "quá hạn"
INSERT INTO classes (id, course_id, teacher_id, code, mode, campus, start_date, max_students, status) VALUES
 (1, 1, 1, 'HSK1-T246-18',  'OFFLINE', 'Cơ sở 1', CURRENT_DATE + 14, 20, 'OPEN'),
 (2, 2, 1, 'HSK2-T246-18',  'OFFLINE', 'Cơ sở 1', CURRENT_DATE + 10, 3,  'OPEN'),     -- sẽ đủ sĩ số (kịch bản 2)
 (3, 2, 1, 'HSK2-T357-20',  'OFFLINE', 'Cơ sở 1', CURRENT_DATE + 21, 15, 'OPEN'),     -- lớp thay thế cùng khóa
 (4, 3, 2, 'TOPIK1-T357-18','ONLINE',  NULL,      CURRENT_DATE + 7,  12, 'OPEN'),
 (5, 4, 3, 'EN-A2-T246-20', 'OFFLINE', 'Cơ sở 2', CURRENT_DATE + 12, 2,  'OPEN'),     -- còn 1 chỗ
 (6, 4, NULL,'EN-A2-CN-09', 'OFFLINE', 'Cơ sở 2', CURRENT_DATE + 45, 15, 'UPCOMING'), -- chưa mở
 (7, 5, 1, 'ZHBIZ-T7-18',   'OFFLINE', 'Cơ sở 1', CURRENT_DATE + 30, 10, 'CLOSED');

INSERT INTO class_schedules (class_id, weekday, start_time, end_time) VALUES
 (1, 2, '18:00', '19:30'), (1, 4, '18:00', '19:30'), (1, 6, '18:00', '19:30'),
 (2, 2, '18:00', '19:30'), (2, 4, '18:00', '19:30'), (2, 6, '18:00', '19:30'),
 (3, 3, '20:00', '21:30'), (3, 5, '20:00', '21:30'), (3, 7, '20:00', '21:30'),
 (4, 3, '18:00', '19:30'), (4, 5, '18:00', '19:30'), (4, 7, '18:00', '19:30'),
 (5, 2, '20:00', '21:30'), (5, 4, '20:00', '21:30'), (5, 6, '20:00', '21:30'),
 (6, 8, '09:00', '11:00'),
 (7, 7, '18:00', '20:00');

INSERT INTO accounts (id, email, password_hash, full_name, role) VALUES
 (1, 'admin@trungtam.local', '$2a$10$9ITN2ka06NM2gcnPSklk1OTxA4k4lpQ3zWI64SPGJWgQNoqq4ovc6', 'Quản trị viên', 'ADMIN'),
 (2, 'staff@trungtam.local', '$2a$10$D..6C/PijVht7ZcLIVyY2.k2S79EldzErjk42SIkLIeGmoH0TYea2', 'Nhân viên tư vấn', 'STAFF');

INSERT INTO students (id, declared_level_id, full_name, phone, email, goal, availability_note) VALUES
 (1, 7, 'Lê Văn An',      '0901000001', 'an.lv@example.com',   'Thi HSK 2', 'Tối 2-4-6'),
 (2, 7, 'Phạm Thị Bình',  '0901000002', 'binh.pt@example.com', 'Thi HSK 2', 'Tối 2-4-6'),
 (3, 7, 'Hoàng Văn Cường','0901000003', 'cuong.hv@example.com','Thi HSK 2', 'Tối các ngày'),
 (4, 2, 'Đỗ Thị Dung',    '0901000004', 'dung.dt@example.com', 'Giao tiếp công việc', 'Sau 20h'),
 (5, 6, 'Vũ Minh Em',     '0901000005', 'em.vm@example.com',   'Du học', 'Tối 2-4-6');

INSERT INTO conversations (id, student_id, session_token, status, created_at, updated_at) VALUES
 (1, 3, 'dev-session-token-0001', 'ACTIVE', now() - INTERVAL '2 hours', now() - INTERVAL '2 hours');

INSERT INTO messages (conversation_id, role, content, tool_name, tool_args, tool_result, created_at) VALUES
 (1, 'USER',      'Mình muốn học HSK 2 tối 2-4-6', NULL, NULL, NULL, now() - INTERVAL '2 hours'),
 (1, 'TOOL',      NULL, 'goi_y_lop', '{"languageId":3,"levelId":7,"weekdays":[2,4,6]}',
                  '{"classes":[{"classId":2,"code":"HSK2-T246-18","availableSeats":1}]}', now() - INTERVAL '2 hours'),
 (1, 'ASSISTANT', 'Lớp HSK2-T246-18 còn 1 chỗ, khai giảng sau 10 ngày...', NULL, NULL, NULL, now() - INTERVAL '2 hours');

-- Lớp 2 (sĩ số 3): 2 CONFIRMED + 1 HOLD còn hạn => đủ chỗ
INSERT INTO registrations (code, student_id, class_id, confirmed_by, conversation_id, source, status,
                           contact_full_name, contact_email, hold_at, expires_at, confirmed_at) VALUES
 ('GC-261201-A1B2', 1, 2, 2,    NULL, 'STAFF', 'CONFIRMED', 'Lê Văn An',     'an.lv@example.com',
   now() - INTERVAL '3 days', now() - INTERVAL '1 day', now() - INTERVAL '2 days'),
 ('GC-261201-C3D4', 2, 2, 2,    NULL, 'STAFF', 'CONFIRMED', 'Phạm Thị Bình', 'binh.pt@example.com',
   now() - INTERVAL '3 days', now() - INTERVAL '1 day', now() - INTERVAL '2 days');
INSERT INTO registrations (code, student_id, class_id, conversation_id, source, status,
                           contact_full_name, contact_email, hold_at, expires_at) VALUES
 ('GC-261221-E5F6', 3, 2, 1, 'AGENT', 'HOLD', 'Hoàng Văn Cường', 'cuong.hv@example.com',
   now() - INTERVAL '2 hours', now() + INTERVAL '46 hours'),
-- Lớp 5 (sĩ số 2): 1 HOLD còn hạn => còn 1 chỗ
 ('GC-261221-G7H8', 4, 5, NULL, 'STAFF', 'HOLD', 'Đỗ Thị Dung', 'dung.dt@example.com',
   now() - INTERVAL '1 hour', now() + INTERVAL '47 hours'),
-- Phiếu HOLD đã quá hạn nhưng worker chưa chạy: KHÔNG được tính chiếm chỗ (BR-09)
 ('GC-261218-J9K0', 5, 1, NULL, 'STAFF', 'HOLD', 'Vũ Minh Em', 'em.vm@example.com',
   now() - INTERVAL '3 days', now() - INTERVAL '1 day');

-- Đồng bộ lại sequence sau khi chèn id tường minh
SELECT setval(pg_get_serial_sequence('languages','id'),     (SELECT MAX(id) FROM languages));
SELECT setval(pg_get_serial_sequence('programs','id'),      (SELECT MAX(id) FROM programs));
SELECT setval(pg_get_serial_sequence('levels','id'),        (SELECT MAX(id) FROM levels));
SELECT setval(pg_get_serial_sequence('courses','id'),       (SELECT MAX(id) FROM courses));
SELECT setval(pg_get_serial_sequence('teachers','id'),      (SELECT MAX(id) FROM teachers));
SELECT setval(pg_get_serial_sequence('classes','id'),       (SELECT MAX(id) FROM classes));
SELECT setval(pg_get_serial_sequence('accounts','id'),      (SELECT MAX(id) FROM accounts));
SELECT setval(pg_get_serial_sequence('students','id'),      (SELECT MAX(id) FROM students));
SELECT setval(pg_get_serial_sequence('conversations','id'), (SELECT MAX(id) FROM conversations));
