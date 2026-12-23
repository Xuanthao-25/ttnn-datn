# Hướng dẫn cho Claude Code: xây dựng Backend (Tuần 5, rồi API đăng ký)

Đồ án: hệ thống đa tác tử quản lý khóa học, tư vấn và đăng ký học tại trung tâm ngoại ngữ.
Trả lời, viết chú thích và thông báo lỗi bằng tiếng Việt có dấu.

## 1. Quy tắc bắt buộc

1. **KHÔNG tự commit.** Không chạy `git add`, `git commit`, `git push`, `git stash`, `git reset`, `git restore`, `git checkout`, không tạo nhánh hay PR. Chỉ được đọc: `git status`, `git diff`, `git log`. Sinh viên tự commit. Cuối mỗi giai đoạn chỉ *gợi ý* nội dung commit.
2. **Làm từng giai đoạn ở mục 5.** Xong một giai đoạn thì báo cáo theo mục 7 rồi DỪNG, chờ sinh viên nói tiếp tục.
3. **`docs/openapi.yaml` là chuẩn** về đường dẫn, tên trường, mã HTTP. Nếu cần khác đặc tả thì hỏi trước.
4. Không sửa `V1__init_schema.sql` và `V1_1__sample_data.sql`: Flyway đã chạy, sửa sẽ lỗi checksum. Thay đổi thì tạo file mới.
5. Không chạy `docker compose down -v` hay xóa dữ liệu, không đọc hoặc in nội dung `.env`, trừ khi sinh viên đồng ý.
6. Không thêm thư viện mới nếu chưa hỏi. Không làm `frontend/`, `agent-service/`, nhóm API `/agent/*`, `/public/chat/*`.
7. Không báo "đã xong" khi chưa chạy test. Không chạy được thì nói rõ lý do.

## 2. Hiện trạng (commit 0b12b8d)

- Đã có: CSDL 14 bảng + view `v_class_seats`, dữ liệu mẫu, khung lỗi/JWT/SĐT/mã phiếu, job hết hạn phiếu, module `auth` (API-01 đến 03).
- Chưa có: API-04 đến 26 (Tuần 5), API-31 đến 37 (đăng ký, Tuần 6).

## 3. Quy ước code

- Node.js 22, ES modules, Express 5, `pg`, zod 4. Lấy `backend/src/modules/auth/` làm mẫu.
- Mỗi module ở `backend/src/modules/<tên>/`:
  - `<tên>.routes.js`: kiểm tra quyền và dữ liệu vào.
  - `<tên>.service.js`: **toàn bộ quy tắc nghiệp vụ**, ném `BusinessError`.
  - `<tên>.repository.js`: chỉ SQL, luôn dùng tham số `$1`, không nối chuỗi. Hàm dùng trong giao dịch nhận `client`.
- Đăng ký router trong `app.js`. CSDL dùng snake_case, JSON dùng camelCase, chuyển qua hàm `to...Dto`.
- Ghi nhiều bảng, hoặc kiểm tra rồi mới ghi, thì dùng `withTransaction`.
- Danh sách phân trang trả `{ items, meta: { page, limit, total } }`; mặc định page 1, limit 20, tối đa 100. Riêng languages, programs, levels trả mảng.
- Quyền: `requireStaff` cho NV và QTV; thêm `requireAdmin` cho API chỉ dành cho QTV.
- Lỗi trả `{"error":{"code","message"}}`. Không trả `password_hash`, không ghi SĐT/email vào log.
- Giờ trả dạng `HH:mm`, ngày dạng `YYYY-MM-DD`. Thứ trong tuần: 2 đến 8, 8 là Chủ nhật.
- PATCH: trường không gửi thì giữ nguyên giá trị cũ.

## 4. Lệnh chạy

```bash
docker compose up -d              # db + migrate + adminer
docker compose logs migrate
cd backend && npm install && npm test
npm run dev                       # /api/v1/health/db ; Swagger: /api/v1/docs
```

Tài khoản dev: `admin@trungtam.local / Admin@123`, `staff@trungtam.local / Staff@123`.

Test tích hợp phải dùng CSDL riêng (ví dụ `ttnn_test`, qua biến `TEST_DATABASE_URL`), không ghi vào CSDL dev. Thiếu biến này thì bỏ qua test tích hợp và nói rõ là đã bỏ qua.

## 5. Các giai đoạn

### Giai đoạn 1: Sửa 6 lỗi nền

- [ ] **Ngày bị lùi 1 ngày.** `2027-01-06` đang trả thành `2027-01-05T17:00:00.000Z`. Thêm vào `db/pool.js`: `pg.types.setTypeParser(1082, (v) => v);`
- [ ] **Dữ liệu mẫu trùng lịch giáo viên.** Nguyễn Thu Hà dạy cả `HSK1-T246-18` và `HSK2-T246-18`. Tạo file mới `database/seed/V1_2__fix_teacher_conflict.sql` với nội dung:
  ```sql
  INSERT INTO teachers (full_name, phone, email, bio, is_active)
  VALUES ('Lý Thu Trang', '0912000004', 'trang.lt@trungtam.local', 'Giáo viên tiếng Trung', TRUE);
  INSERT INTO teacher_languages (teacher_id, language_id)
  SELECT t.id, l.id FROM teachers t, languages l
  WHERE t.email = 'trang.lt@trungtam.local' AND l.code = 'ZH';
  UPDATE classes SET teacher_id = (SELECT id FROM teachers WHERE email = 'trang.lt@trungtam.local')
  WHERE code = 'HSK2-T246-18';
  ```
  Chạy bằng `docker compose up migrate`.
- [ ] **Token của tài khoản bị khóa vẫn dùng được.** `requireStaff` phải đọc `is_active` và `role` từ CSDL ở mỗi yêu cầu; không tồn tại hoặc bị khóa thì trả 401. `req.user.role` lấy từ CSDL, không lấy từ token.
- [ ] **Trùng dữ liệu bị thành lỗi 500.** Thêm mã `DUPLICATE_VALUE: 409` vào `ErrorCode`. `errorHandler` đổi lỗi PostgreSQL `23505` thành mã này, kèm `fields` suy ra từ tên constraint; không lộ câu SQL. Khóa ngoại không tồn tại (`23503`) trả `VALIDATION_ERROR` 400.
- [ ] **Chưa kiểm tra params và query.** Thêm `validateParams`, `validateQuery` và schema dùng chung cho `id`, `page`, `limit`, boolean. Express 5 không cho gán lại `req.query`, nên lưu kết quả ở chỗ khác, ví dụ `req.validated.query`. Boolean chỉ nhận `true`/`false`; không dùng `z.coerce.boolean()` vì chuỗi `"false"` sẽ thành true.
- [ ] **Cấu hình lệch.** `backend/Dockerfile` đổi sang `node:22-alpine`, `engines` thành `>=22`, CORS mặc định trong `config/env.js` thành `http://localhost:4200`.

Hoàn thành khi: test cũ vẫn đạt; ngày trả đúng; token của tài khoản bị khóa trả 401; `id=abc` trả 400.

### Giai đoạn 2: Danh mục và khóa học (API-07 đến 13)

- [ ] GET languages, programs, levels: công khai. POST, PATCH: QTV.
- [ ] Không cho đổi `languageId` của chương trình hoặc trình độ đang được khóa học dùng: `IN_USE` 409.
- [ ] GET courses: NV, QTV, gồm cả khóa ẩn; lọc `languageId`, `levelId`, `isActive`. POST, PATCH: QTV.
- [ ] Chương trình và trình độ của khóa phải cùng ngôn ngữ, sai thì `VALIDATION_ERROR` 400. Khi PATCH phải kiểm tra trên giá trị sau khi gộp.
- [ ] Ẩn/hiện khóa bằng `isActive`. Không có API xóa.

### Giai đoạn 3: Giáo viên và học viên (API-14 đến 16, 23 đến 26)

- [ ] Giáo viên: xem NV, QTV; ghi QTV. Lưu giáo viên và `teacher_languages` trong một giao dịch.
- [ ] Học viên: NV, QTV. Chuẩn hóa SĐT bằng `normalizePhone` trước khi lưu và so khớp; `+84912345678` và `0912345678` là một người. SĐT sai định dạng trả `INVALID_STUDENT_INFO` 422; SĐT đã có trả `DUPLICATE_VALUE` 409.
- [ ] Tìm học viên theo tên hoặc SĐT, chuẩn hóa SĐT khi từ khóa có dạng `+84`. Ký tự `%` và `_` trong từ khóa phải được escape.
- [ ] API-24 trả hồ sơ kèm lịch sử phiếu.

### Giai đoạn 4: Lớp học, xem và tạo (API-17, 18, 19)

Trước khi làm, hỏi sinh viên chốt hai đề xuất ở mục 6.

- [ ] Trả `occupiedSeats`, `availableSeats` từ `v_class_seats`; `isFull` suy ra khi còn 0 chỗ, không lưu.
- [ ] Tạo lớp và lịch trong một giao dịch, trạng thái ban đầu UPCOMING, `teacherId` được để trống.
- [ ] Lớp OFFLINE phải có `campus`; `endTime` sau `startTime`; các buổi trong cùng một lớp không chồng nhau.
- [ ] Giáo viên phải đang hoạt động và dạy ngôn ngữ của khóa: `TEACHER_LANGUAGE_MISMATCH` 422 khi sai ngôn ngữ.
- [ ] Trùng lịch dạy: `TEACHER_SCHEDULE_CONFLICT` 409. Bỏ qua lớp CLOSED. Hai khung giờ giao nhau khi `start1 < end2 AND start2 < end1`; tan lúc 19:30 và học tiếp lúc 19:30 là không trùng. Khóa dòng giáo viên bằng `FOR UPDATE` trước khi kiểm tra.

### Giai đoạn 5: Lớp học, sửa và trạng thái (API-20, 21, 22)

- [ ] Sửa lớp: khóa dòng lớp bằng `FOR UPDATE`; kiểm tra lại ngôn ngữ và trùng lịch trên giá trị sau khi gộp, loại trừ chính lớp đó.
- [ ] Sĩ số mới nhỏ hơn số chỗ đã chiếm: `MAX_STUDENTS_TOO_LOW` 409.
- [ ] Mở lớp chưa có giáo viên: `INVALID_STATUS_TRANSITION` 409. Không cho bỏ giáo viên của lớp đang OPEN.
- [ ] Khi mở lại lớp CLOSED phải kiểm tra trùng lịch lại.
- [ ] API-22: danh sách phiếu của lớp, lọc trạng thái, có phân trang.

### Giai đoạn 6: Tài khoản và test tự động (API-04 đến 06)

- [ ] Chỉ QTV; NV gọi thì 403. Mật khẩu tối thiểu 8 ký tự, băm bcrypt.
- [ ] Không tự khóa chính mình.
- [ ] Bổ sung test còn thiếu cho giai đoạn 1 đến 5.

### Giai đoạn 7: Kiểm thử tổng hợp Tuần 5

- [ ] Chạy toàn bộ test; đối chiếu 26 API với `openapi.yaml`; thêm `DUPLICATE_VALUE` vào tài liệu.
- [ ] Tạo `docs/kiem-thu-tuan-5.md`: mỗi API có ít nhất một trường hợp đúng và một trường hợp sai, gồm phương thức, URL, body, mã HTTP mong đợi. API danh mục công khai (API-07) dùng `languageId` sai làm trường hợp sai. Sinh viên tự chạy Postman và chụp ảnh theo danh sách này.

### Giai đoạn 8: Đăng ký khóa học (API-31 đến 37, thuộc Tuần 6 trong đề cương)

Chỉ bắt đầu khi Tuần 5 đã xong và sinh viên yêu cầu.

- [ ] Số chỗ còn = sĩ số tối đa trừ (CONFIRMED + HOLD còn hạn). HOLD quá hạn không chiếm chỗ dù job chưa chạy (BR-09).
- [ ] API-31 chỉ đọc, kiểm tra theo thứ tự: lớp tồn tại (404 `CLASS_NOT_FOUND`), lớp OPEN và khóa kích hoạt, còn chỗ, không trùng. Ba điều kiện sau trả HTTP 200 với `eligible: false` và `reasonCode`; `CLASS_FULL` kèm tối đa 3 `alternatives` cùng khóa còn chỗ.
- [ ] API-31 cho gọi không cần đăng nhập, khi đó **bỏ qua** `studentPhone` để không lộ SĐT đã đăng ký (BR-10).
- [ ] API-35: trong một giao dịch, khóa dòng lớp `SELECT ... FOR UPDATE`, chạy lại đủ 4 điều kiện, tìm hoặc tạo học viên theo SĐT, rồi tạo phiếu HOLD nguồn STAFF. Tại bước này vi phạm trả 409.
- [ ] Nếu SĐT đã có hồ sơ thì không ghi đè hồ sơ; thông tin vừa xác nhận lưu ở `contact_full_name`, `contact_email`.
- [ ] `expires_at` = hiện tại + `hold_hours` trong `system_settings` (mặc định 48). Mã phiếu sinh bằng `newRegistrationCode`; trùng mã thì sinh lại.
- [ ] API-36: chỉ HOLD còn hạn thành CONFIRMED; quá hạn trả `REGISTRATION_EXPIRED`; trạng thái khác trả `INVALID_STATUS_TRANSITION`. Lưu người và thời điểm xác nhận.
- [ ] API-37: chỉ HOLD thành CANCELLED, bắt buộc có lý do.
- [ ] API-36 và 37 khóa dòng phiếu trước khi đổi trạng thái.
- [ ] API-32: sai mã hoặc SĐT đều trả cùng một lỗi `AUTH_FAILED`; sai 3 lần trong 15 phút trả `TOO_MANY_ATTEMPTS`, dùng cấu hình có sẵn trong `env.js`. Che SĐT bằng `maskPhone`.
- [ ] Không có trường hay API thanh toán (BR-08).
- [ ] Test bắt buộc: hai yêu cầu đồng thời vào chỗ cuối chỉ một thành công (NFR-08).

## 6. Hai điểm thiết kế cần sinh viên chốt

Tài liệu chưa quy định. Đây là đề xuất, chưa phải quyết định:

1. **Ngày kết thúc lớp khi xét trùng lịch.** Bảng `classes` không có ngày kết thúc. Đề xuất: đếm các buổi theo lịch tuần từ `start_date` đến đủ `total_sessions` để ra ngày học cuối. Hai lớp chỉ trùng khi giao cả khoảng ngày, thứ và giờ.
2. **Chuyển trạng thái lớp.** Đề xuất cho phép UPCOMING → OPEN, UPCOMING → CLOSED, OPEN → CLOSED, CLOSED → OPEN. Còn lại trả `INVALID_STATUS_TRANSITION`.

## 7. Báo cáo cuối mỗi giai đoạn

1. API đã xong và file đã thêm hoặc sửa.
2. Kết quả test thực tế: số đạt, lỗi, bỏ qua.
3. Các yêu cầu nên thử trên Postman, gồm trường hợp đúng và sai.
4. Điểm còn thiếu hoặc cần sinh viên quyết định.
5. Gợi ý nội dung commit. Không tự commit.
