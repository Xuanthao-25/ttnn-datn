# Kiểm thử Tuần 5: 26 API quản trị (Postman)

Mỗi API có ít nhất một trường hợp đúng và một trường hợp sai. Chạy theo thứ tự từ trên xuống, chụp ảnh màn hình từng yêu cầu (URL, body, mã HTTP, phần trả về) và đặt tên ảnh theo cột **Ảnh**.

## 0. Chuẩn bị

- Khởi động: `docker compose up -d`, rồi `cd backend && npm run dev`.
- Địa chỉ gốc: `http://localhost:8080/api/v1` (biến Postman `{{base}}`).
- Tài khoản dev: `admin@trungtam.local / Admin@123` (QTV), `staff@trungtam.local / Staff@123` (NV).
- Đăng nhập (API-01) hai lần, lưu hai token vào biến `{{admin}}` và `{{staff}}`. Các yêu cầu cần đăng nhập thêm header `Authorization: Bearer {{admin}}` hoặc `{{staff}}` theo cột **Token**.
- Dữ liệu mẫu dùng trong tài liệu: ngôn ngữ 1 = EN, 2 = KO, 3 = ZH; chương trình 3 = Luyện thi HSK (ZH); trình độ 1 = A1 (EN), 6 = HSK1, 8 = HSK3 (ZH); khóa 1 = ZH-HSK1; giáo viên 1 = Nguyễn Thu Hà (ZH), 3 = Trần Minh Đức (EN); lớp 2 = HSK2-T246-18 (sĩ số 3), lớp 6 = EN-A2-CN-09 (chưa có giáo viên); học viên 1 đến 5 (SĐT `0901000001` đến `0901000005`).
- Dữ liệu mẫu được sinh theo ngày chạy migration, nên các chỗ ghi `{ngày}` hãy lấy từ kết quả `GET /classes/1`.
- Cuối buổi, các bản ghi bạn tạo (tài khoản, lớp, khóa, học viên...) vẫn nằm trong CSDL dev. Muốn dữ liệu sạch thì tạo lại CSDL, không xóa tay.

Mã lỗi trả dạng `{"error":{"code","message"}}`. Cột **HTTP** là mã mong đợi.

## 1. Xác thực (Auth)

| API | Trường hợp | Phương thức, URL | Token | Body | HTTP | Ảnh |
|---|---|---|---|---|---|---|
| 01 | Đúng | POST `/auth/login` | không | `{"email":"admin@trungtam.local","password":"Admin@123"}` | 200, có `accessToken` | api01-dung |
| 01 | Sai: mật khẩu sai | POST `/auth/login` | không | `{"email":"admin@trungtam.local","password":"sai"}` | 401 `UNAUTHORIZED` | api01-sai |
| 02 | Đúng | GET `/auth/me` | admin | | 200 | api02-dung |
| 02 | Sai: không token | GET `/auth/me` | không | | 401 | api02-sai |
| 03 | Đúng (chạy sau API-05, dùng tài khoản kiểm thử, xem mục 2) | PATCH `/auth/password` | tài khoản kiểm thử | `{"currentPassword":"Kiemthu@123","newPassword":"Kiemthu@456"}` | 204 | api03-dung |
| 03 | Sai: mật khẩu mới ngắn | PATCH `/auth/password` | admin | `{"currentPassword":"Admin@123","newPassword":"123"}` | 400 `VALIDATION_ERROR` | api03-sai |

## 2. Tài khoản (Accounts, chỉ QTV)

| API | Trường hợp | Phương thức, URL | Token | Body | HTTP | Ảnh |
|---|---|---|---|---|---|---|
| 04 | Đúng | GET `/accounts?role=STAFF&limit=10` | admin | | 200, có `items`, `meta`, không có trường mật khẩu | api04-dung |
| 04 | Sai: NV gọi | GET `/accounts` | staff | | 403 `FORBIDDEN` | api04-sai |
| 04 | Sai: vai trò không có | GET `/accounts?role=ROOT` | admin | | 400 | api04-sai2 |
| 05 | Đúng | POST `/accounts` | admin | `{"email":"kiemthu@trungtam.local","password":"Kiemthu@123","fullName":"Nhân viên kiểm thử","role":"STAFF"}` | 201 (ghi lại `id`) | api05-dung |
| 05 | Sai: mật khẩu 7 ký tự | POST `/accounts` | admin | `{"email":"b@trungtam.local","password":"1234567","fullName":"B","role":"STAFF"}` | 400, `fields` có `password` | api05-sai |
| 05 | Sai: trùng email (gửi lại yêu cầu đúng) | POST `/accounts` | admin | như trường hợp đúng | 409 `DUPLICATE_VALUE` | api05-sai2 |
| 06 | Đúng: khóa tài khoản kiểm thử | PATCH `/accounts/{id}` | admin | `{"isActive":false}` | 200, `isActive` là false; token cũ của tài khoản này gọi `/auth/me` trả 401 | api06-dung |
| 06 | Sai: tự khóa chính mình | PATCH `/accounts/1` | admin | `{"isActive":false}` | 403 `FORBIDDEN` | api06-sai |
| 06 | Sai: hạ quyền QTV đang hoạt động cuối cùng (chỉ có một QTV) | PATCH `/accounts/1` | admin | `{"role":"STAFF"}` | 403 `FORBIDDEN` | api06-sai2 |

## 3. Danh mục (Catalog)

| API | Trường hợp | Phương thức, URL | Token | Body | HTTP | Ảnh |
|---|---|---|---|---|---|---|
| 07 | Đúng | GET `/languages`, `/programs?languageId=3`, `/levels?languageId=3` | không | | 200, mảng | api07-dung |
| 07 | Sai: `languageId` sai | GET `/programs?languageId=abc` | không | | 400 `VALIDATION_ERROR` | api07-sai |
| 08 | Đúng | POST `/languages` | admin | `{"code":"JA","name":"Tiếng Nhật"}` | 201 (ghi lại `id`) | api08-dung |
| 08 | Sai: NV gọi | POST `/languages` | staff | `{"code":"JB","name":"x"}` | 403 | api08-sai |
| 08 | Sai: trùng mã | POST `/languages` | admin | `{"code":"ZH","name":"Trùng"}` | 409 `DUPLICATE_VALUE` | api08-sai2 |
| 09 | Đúng | PATCH `/languages/{id JA}` | admin | `{"name":"Tiếng Nhật (JLPT)"}` | 200, `code` giữ nguyên | api09-dung |
| 09 | Sai: đổi ngôn ngữ của chương trình đang có khóa | PATCH `/programs/3` | admin | `{"languageId":1}` | 409 `IN_USE` | api09-sai |

## 4. Khóa học (Courses)

| API | Trường hợp | Phương thức, URL | Token | Body | HTTP | Ảnh |
|---|---|---|---|---|---|---|
| 10 | Đúng: gồm cả khóa ẩn | GET `/courses?languageId=3&limit=10` | staff | | 200, thấy cả `ZH-BIZ3` (ẩn) | api10-dung |
| 10 | Sai: `limit` quá lớn | GET `/courses?limit=101` | staff | | 400 | api10-sai |
| 11 | Đúng | GET `/courses/1` | staff | | 200 | api11-dung |
| 11 | Sai: không có | GET `/courses/999` | staff | | 404 `NOT_FOUND` | api11-sai |
| 11 | Sai: id không phải số | GET `/courses/abc` | staff | | 400 | api11-sai2 |
| 12 | Đúng | POST `/courses` | admin | `{"programId":3,"levelId":8,"code":"ZH-HSK3","name":"Tiếng Trung HSK3","tuitionFee":4500000,"totalSessions":24,"sessionMinutes":90}` | 201 (ghi lại `id`) | api12-dung |
| 12 | Sai: trình độ khác ngôn ngữ chương trình | POST `/courses` | admin | như trên nhưng `"levelId":1,"code":"ZH-X"` | 400, `fields` có `levelId` | api12-sai |
| 13 | Đúng: ẩn khóa | PATCH `/courses/{id ZH-HSK3}` | admin | `{"isActive":false}` | 200, các trường khác giữ nguyên | api13-dung |
| 13 | Sai: đổi sang trình độ khác ngôn ngữ | PATCH `/courses/{id ZH-HSK3}` | admin | `{"levelId":1}` | 400 | api13-sai |
| 13 | Sai: đổi ngôn ngữ của khóa đã có lớp | PATCH `/courses/1` | admin | `{"programId":1,"levelId":1}` | 409 `IN_USE` | api13-sai2 |
| 13 | Sai: tăng số buổi làm trùng lịch giáo viên (chạy sau `api19-dung2`) | PATCH `/courses/1` | admin | `{"totalSessions":400}` | 409 `TEACHER_SCHEDULE_CONFLICT` | api13-sai3 |

## 5. Giáo viên (Teachers)

| API | Trường hợp | Phương thức, URL | Token | Body | HTTP | Ảnh |
|---|---|---|---|---|---|---|
| 14 | Đúng | GET `/teachers?languageId=3` | staff | | 200, mọi giáo viên có ngôn ngữ 3 | api14-dung |
| 14 | Sai | GET `/teachers?languageId=abc` | staff | | 400 | api14-sai |
| 15 | Đúng | POST `/teachers` | admin | `{"fullName":"Phạm Văn Kiểm","phone":"0912000099","email":"kiem.pv@trungtam.local","languageIds":[3]}` | 201 (ghi lại `id`) | api15-dung |
| 15 | Sai: thiếu `fullName` | POST `/teachers` | admin | `{"languageIds":[3]}` | 400 | api15-sai |
| 15 | Sai: ngôn ngữ không tồn tại | POST `/teachers` | admin | `{"fullName":"A","languageIds":[999]}` | 400 | api15-sai2 |
| 16 | Đúng | PATCH `/teachers/{id}` | admin | `{"languageIds":[1,3]}` | 200, `languageIds` là `[1,3]` | api16-dung |
| 16 | Sai: không có | PATCH `/teachers/999` | admin | `{"bio":"x"}` | 404 | api16-sai |
| 16 | Sai: ngừng giáo viên đang có lớp chưa đóng | PATCH `/teachers/1` | admin | `{"isActive":false}` | 409 `IN_USE` | api16-sai2 |
| 16 | Sai: bỏ ngôn ngữ đang dùng ở lớp chưa đóng | PATCH `/teachers/1` | admin | `{"languageIds":[1]}` | 409 `IN_USE` | api16-sai3 |

## 6. Lớp học (Classes)

| API | Trường hợp | Phương thức, URL | Token | Body | HTTP | Ảnh |
|---|---|---|---|---|---|---|
| 17 | Đúng | GET `/classes?status=OPEN&limit=10` | staff | | 200, lớp `HSK2-T246-18` có `occupiedSeats` 3, `availableSeats` 0, `isFull` true (tại thời điểm dữ liệu mẫu) | api17-dung |
| 17 | Sai: `FULL` không phải trạng thái lưu | GET `/classes?status=FULL` | staff | | 400 | api17-sai |
| 18 | Đúng | GET `/classes/2` | staff | | 200, có `schedules` giờ dạng `HH:mm` | api18-dung |
| 18 | Sai | GET `/classes/999` | staff | | 404 `CLASS_NOT_FOUND` | api18-sai |
| 19 | Đúng: lớp chưa có giáo viên | POST `/classes` | staff | `{"courseId":1,"code":"HSK1-KT-01","mode":"OFFLINE","campus":"Cơ sở 1","startDate":"{ngày}","maxStudents":15,"schedules":[{"weekday":7,"startTime":"08:00","endTime":"09:30"}]}` | 201, `status` UPCOMING, `teacherId` null (ghi lại `id`) | api19-dung |
| 19 | Đúng: lớp có giáo viên, khác thời kỳ với lớp 1 | POST `/classes` | staff | `{"courseId":1,"teacherId":1,"code":"HSK1-KT-05","mode":"ONLINE","startDate":"2028-01-03","maxStudents":10,"schedules":[{"weekday":2,"startTime":"18:00","endTime":"19:30"}]}` | 201 (ghi lại `id`) | api19-dung2 |
| 19 | Sai: giáo viên dạy tiếng Anh cho khóa tiếng Trung | POST `/classes` | staff | như trên, `"code":"HSK1-KT-02","teacherId":3` | 422 `TEACHER_LANGUAGE_MISMATCH` | api19-sai |
| 19 | Sai: trùng lịch giáo viên 1 | POST `/classes` | staff | `{"courseId":1,"teacherId":1,"code":"HSK1-KT-03","mode":"ONLINE","startDate":"{ngày khai giảng của lớp 1}","maxStudents":10,"schedules":[{"weekday":2,"startTime":"18:30","endTime":"20:00"}]}` | 409 `TEACHER_SCHEDULE_CONFLICT` | api19-sai2 |
| 19 | Sai: OFFLINE thiếu `campus` | POST `/classes` | staff | như trường hợp đúng, bỏ `campus`, `"code":"HSK1-KT-04"` | 400 | api19-sai3 |
| 20 | Đúng | PATCH `/classes/{id lớp mới}` | staff | `{"maxStudents":20}` | 200, các trường khác giữ nguyên | api20-dung |
| 20 | Sai: sĩ số thấp hơn số chỗ đã chiếm | PATCH `/classes/2` | staff | `{"maxStudents":2}` | 409 `MAX_STUDENTS_TOO_LOW` | api20-sai |
| 21 | Đúng | PATCH `/classes/{id lớp mới}/status` | staff | `{"status":"CLOSED"}` | 200 | api21-dung |
| 21 | Đúng: mở lớp có giáo viên hợp lệ | PATCH `/classes/{id HSK1-KT-05}/status` | staff | `{"status":"OPEN"}` | 200, `status` là OPEN | api21-dung2 |
| 21 | Sai: mở lớp chưa có giáo viên | PATCH `/classes/6/status` | staff | `{"status":"OPEN"}` | 409 `INVALID_STATUS_TRANSITION` | api21-sai |
| 22 | Đúng | GET `/classes/2/registrations?status=HOLD` | staff | | 200, có `items`, `meta` | api22-dung |
| 22 | Đúng: phiếu HOLD quá hạn tính là EXPIRED | GET `/classes/1/registrations?status=EXPIRED` | staff | | 200, có phiếu `GC-261218-J9K0` trạng thái EXPIRED | api22-dung2 |
| 22 | Sai: lớp không có | GET `/classes/999/registrations` | staff | | 404 `CLASS_NOT_FOUND` | api22-sai |

## 7. Học viên (Students)

| API | Trường hợp | Phương thức, URL | Token | Body | HTTP | Ảnh |
|---|---|---|---|---|---|---|
| 23 | Đúng: tìm theo SĐT dạng +84 | GET `/students?q=%2B84901000001` | staff | | 200, thấy học viên `0901000001` | api23-dung |
| 23 | Sai: `limit` bằng 0 | GET `/students?limit=0` | staff | | 400 | api23-sai |
| 24 | Đúng | GET `/students/1` | staff | | 200, có mảng `registrations` | api24-dung |
| 24 | Đúng: phiếu quá hạn trong lịch sử | GET `/students/5` | staff | | 200, phiếu `GC-261218-J9K0` có `status` EXPIRED | api24-dung2 |
| 24 | Sai | GET `/students/999` | staff | | 404 | api24-sai |
| 25 | Đúng: SĐT +84 được chuẩn hóa | POST `/students` | staff | `{"fullName":"Nguyễn Kiểm Thử","phone":"+84912345678","email":"kt@example.com"}` | 201, `phone` là `0912345678` (ghi lại `id`) | api25-dung |
| 25 | Sai: SĐT sai định dạng | POST `/students` | staff | `{"fullName":"Nguyễn Kiểm Thử","phone":"123"}` | 422 `INVALID_STUDENT_INFO` | api25-sai |
| 25 | Sai: SĐT đã có (gửi lại với `0912345678`) | POST `/students` | staff | `{"fullName":"Trùng","phone":"0912345678"}` | 409 `DUPLICATE_VALUE` | api25-sai2 |
| 26 | Đúng | PATCH `/students/{id}` | staff | `{"goal":"Thi HSK3"}` | 200, `phone` giữ nguyên | api26-dung |
| 26 | Sai: đổi sang SĐT của người khác | PATCH `/students/{id}` | staff | `{"phone":"0901000001"}` | 409 `DUPLICATE_VALUE` | api26-sai |

## 8. Kiểm tra chung

| Trường hợp | Yêu cầu | HTTP |
|---|---|---|
| Không token ở API cần đăng nhập | GET `/courses` | 401 |
| Token của tài khoản bị khóa (khóa ở API-06, dùng lại token cũ) | GET `/auth/me` | 401 |
| id không phải số ở mọi API có `{id}` | GET `/classes/abc` | 400 |
| Ngày trả đúng định dạng | `GET /classes/1`, `startDate` dạng `YYYY-MM-DD` (không có `T17:00:00.000Z`) | 200 |
| Lịch dữ liệu mẫu không còn trùng | `GET /classes/2`, `teacherId` là 4 (Lý Thu Trang) | 200 |
