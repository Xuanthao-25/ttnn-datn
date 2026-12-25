# Thiết kế giao diện (từ Figma Make)

Mã nguồn trong thư mục này chỉ để **tham khảo thiết kế**, không phải mã của hệ thống. Dữ liệu trong đó là dữ liệu mẫu, chưa gọi API.

## Quy tắc áp dụng cho mọi màn hình

Các quy tắc này được ưu tiên hơn bản thiết kế bên dưới. Giao diện viết bằng Angular 22 và Angular Material trong `frontend/`; không chép React hay Tailwind, không dùng dữ liệu mẫu, mọi dữ liệu lấy từ API.

1. Bỏ các phần chỉ để xem thử: nút "Xem thử vai trò", dòng "Bản xem trước chưa kết nối...", khung "Thử với phiếu mẫu", chữ "Dữ liệu mẫu".
2. Tên hiển thị là "Trung tâm ngoại ngữ", không dùng "Lingua Center".
3. Hạn giữ chỗ hiện cả ngày và giờ, theo múi giờ Việt Nam. Trong Angular: `{{ expiresAt | date: 'dd/MM/yyyy HH:mm' : '+0700' }}`.
4. Bốn ô đếm ở trang Phiếu giữ chỗ lấy `meta.total` của API-33 khi lọc từng trạng thái, không đếm trên các dòng đang hiện.
5. Trang Lớp học có bộ lọc theo tham số của API-17 (`courseId`, `status`); trang Khóa học theo tham số của API-10 (`languageId`, `levelId`, `isActive`).
6. Trang Tài khoản có nút Sửa để đổi họ tên và vai trò (API-06).

## 1. Tình trạng

| Phần | File Figma Make | Thư mục | Tình trạng |
|---|---|---|---|
| Trang quản trị | `5ltEwqTzck4wcy0wwsjgHg` | `quan-tri/` | Đã lưu 5 file mã nguồn |
| Trang công khai và đăng nhập | `qRpqBjepT0WgxDWTLyFXmE` | `cong-khai/` | Đã lưu 2 file mã nguồn |

Cả hai phần dùng React, TypeScript và Tailwind CSS 4:

| File | Nội dung |
|---|---|
| `cong-khai/src/App.tsx` | Toàn bộ màn hình, thành phần, biểu tượng và dữ liệu mẫu của trang công khai và đăng nhập |
| `cong-khai/src/index.css` | Font, màu chủ đề, kiểu nền |
| `quan-tri/src/App.tsx` | Khung trang, menu, danh sách phiếu, tạo phiếu, hộp thoại phiếu |
| `quan-tri/src/management.tsx` | Các màn quản lý, cấu hình, thống kê, đổi mật khẩu |
| `quan-tri/src/ui.tsx` | Thành phần dùng chung và biểu tượng |
| `quan-tri/src/index.css` | Font, màu chủ đề, kiểu nền |
| `quan-tri/src/data.ts` | Kiểu dữ liệu, dữ liệu mẫu, hàm định dạng ngày và tiền |

Không tải các file cấu hình (`package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `main.tsx`, `vite-env.d.ts`, `.gitattributes`), `favicon.png` và các ảnh PNG đính kèm (công khai 4, quản trị 2). Các file đã lưu không tham chiếu tới ảnh nào.

## 2. Màn hình

### 2.1. Trang công khai và đăng nhập

| Địa chỉ | Màn hình | Nội dung chính |
|---|---|---|
| `#` hoặc `#danh-sach` | Lớp đang mở (trang đầu) | Lọc khóa học, thứ, hình thức; thẻ lớp gồm lịch tuần, học phí, số chỗ còn; phân trang |
| `#chi-tiet-lop/<mã lớp>` | Chi tiết lớp | Thông tin lớp, lịch tuần; nút "Kiểm tra điều kiện đăng ký", lớp đủ chỗ thì gợi ý tối đa 3 lớp cùng khóa |
| `#khoa-hoc` | Khóa học | Lọc ngôn ngữ, trình độ, chương trình; thẻ khóa; 6 khóa mỗi trang |
| `#chi-tiet-khoa/<mã khóa>` | Chi tiết khóa học | Thông tin khóa; các lớp đang mở của khóa |
| `#tra-cuu-phieu` | Tra cứu phiếu | Nhập mã phiếu và SĐT; kết quả gồm trạng thái, lớp, hạn giữ chỗ, SĐT đã che |
| `#dang-nhap-nhan-vien` | Đăng nhập nhân viên | Email, mật khẩu; trạng thái đang đăng nhập và báo sai |

Trạng thái rỗng: không có khóa hoặc lớp phù hợp bộ lọc, khóa chưa có lớp đang mở.

Khách không tự giữ chỗ trên trang này: khi đủ điều kiện, trang hướng dẫn liên hệ nhân viên tư vấn. Thiết kế chưa có màn hình chat (API-38 đến 40); phần này để làm sau.

Các phần chỉ để xem thử: khối "Thử với phiếu mẫu", tham số `?xem-truoc=chua-co-lop`, các dòng "Bản xem trước", và đăng nhập luôn báo sai sau 1,6 giây.

### 2.2. Trang quản trị

Địa chỉ dùng dạng `#<tên>`. "NV" là nhân viên, "QTV" là quản trị viên.

| Địa chỉ | Màn hình | Quyền | Nội dung chính |
|---|---|---|---|
| `#tickets` | Phiếu giữ chỗ (mặc định) | NV, QTV | 4 thẻ đếm theo trạng thái (bấm để lọc); lọc trạng thái, lớp, nguồn; bảng phiếu |
| `#create` | Tạo phiếu tại quầy | NV, QTV | 3 bước: Chọn lớp, Điều kiện, Thông tin; lớp đủ chỗ thì gợi ý tối đa 3 lớp thay thế |
| `#classes` | Lớp học | NV, QTV | Bảng lớp; thêm, sửa lớp và buổi học; mở, đóng, mở lại; phiếu của lớp |
| `#students` | Học viên | NV, QTV | Tìm theo tên hoặc SĐT; thêm; hồ sơ kèm lịch sử phiếu |
| `#courses` | Khóa học | NV xem, QTV ghi | Bảng khóa; thêm, sửa, ẩn hoặc hiện |
| `#teachers` | Giáo viên | NV xem, QTV ghi | Bảng giáo viên; thêm, sửa, ngừng hoạt động |
| `#catalog` | Danh mục | QTV | 3 tab: Ngôn ngữ, Chương trình, Trình độ |
| `#accounts` | Tài khoản | QTV | Thêm; khóa và mở khóa |
| `#settings` | Cấu hình | QTV | Thời hạn giữ chỗ, 1 đến 168 giờ |
| `#stats` | Thống kê | QTV | 3 chỉ số; biểu đồ cột số phiếu theo trạng thái |
| `#password` | Đổi mật khẩu | NV, QTV | Mở từ menu tài khoản |

Màn hình phụ: không có quyền truy cập, không tìm thấy trang, đã đăng xuất.

Hộp thoại phiếu có 3 dạng: chi tiết, xác nhận (ghi chú không bắt buộc), hủy (bắt buộc có lý do).

Các phần chỉ để xem thử, không đưa vào hệ thống thật: nút "Xem thử vai trò", mật khẩu mẫu `Demo1234`, nút "Vào lại bản xem thử".

## 3. Màu

### Màu chủ đề (`index.css`)

| Tên | Quản trị | Công khai | Dùng cho |
|---|---|---|---|
| `primary` | `#005CBB` | `#005CBB` | Nút chính, liên kết, mục đang chọn |
| `canvas` | `#F7F9FC` | `#F7F9FC` (ghi thẳng, không đặt tên) | Nền trang, nền khối chi tiết |
| `line` | `#D7DEE8` | `#D7DEE8` | Viền, đường kẻ |
| `ink` | `#152743` | `#162741` | Chữ chính |
| `muted` | `#4C5D74` | `#475970` | Chữ phụ |

### Màu trạng thái, trang quản trị

| Trạng thái | Nền | Chữ |
|---|---|---|
| Đang giữ chỗ | `#FFF0DD` | `#854600` |
| Đã xác nhận, Đang mở, Đang hiện, Đang hoạt động, Hoạt động | `#E5F5EB` | `#14633D` |
| Hết hạn, Đủ chỗ, Đã khóa | `#FDEBEC` | `#A22230` |
| Sắp mở | `#E6F0FE` | `#0054A7` |
| Đã hủy, Đã đóng, và trạng thái khác (Đang ẩn, Ngừng hoạt động) | `#EBEFF4` | `#475569` |

### Màu trạng thái, trang công khai

| Trạng thái | Nền | Chữ | Viền |
|---|---|---|---|
| Đang mở | `#E4F4EB` | `#176542` | không |
| Đủ chỗ | `#FCE9EA` | `#A32737` | không |
| Đang giữ chỗ | `#FCECD7` | `#854600` | không |
| Khối báo đủ điều kiện | `#EAF6EF` | `#176542` | `#B7DDC9` |
| Khối báo lỗi, báo hết chỗ | `#FCEFF1` | `#A32737` | `#EFC3CA` |

### Màu khác, trang công khai

| Mã | Dùng cho |
|---|---|
| `#004C9C` | Nút chính khi rê chuột |
| `#EAF3FF`, viền `#D2E3FA` | Khối đầu trang, nền biểu tượng, nhãn chương trình; nút phụ khi rê chuột |
| `#F3F6FB` | Nền khối lịch tuần và khối thông tin |
| `#E8EDF4` | Ngày không học, nút bị khóa |
| `#DCEBFF`, `#B1CEF3`, `#B7D1F4`, `#AAC8F1`, `#AECAF0`, `#9FC2F1`, `#8CB7EE`, `#659FE6` | Hình minh họa SVG |

### Màu khác, trang quản trị

| Mã | Dùng cho |
|---|---|
| `#004B9A` | Nút chính khi rê chuột |
| `#A52230`, `#841623` | Nút nguy hiểm và chữ lỗi; nút nguy hiểm khi rê chuột |
| `#E3EFFF` | Nền mục menu đang chọn |
| `#E4EFFF` | Nền ảnh đại diện |
| `#EAF2FD` | Nền biểu tượng bộ lọc, nhãn đếm |
| `#E8F2FF`, viền `#C8DDF8` | Trang hiện tại ở phân trang |
| `#E8EFF8` | Số bước chưa tới |
| `#F2F6FB`, `#F8FAFE` | Đầu bảng; dòng bảng khi rê chuột |
| `#183653` | Nền thông báo nổi |
| `#124A82` | Chữ thông báo thông tin |
| `#10223D` (mờ 45 đến 50%) | Lớp phủ sau hộp thoại, menu |
| `#C47925`, `#298458`, `#64748B`, `#B53947` | Cột biểu đồ: giữ chỗ, xác nhận, hủy, hết hạn |

Trang quản trị dùng thêm một số màu có sẵn của Tailwind: `blue-50`, `blue-200`, `red-50`, `red-200`, `slate-50`, `slate-100`.

## 4. Font

Cả hai phần dùng Roboto (Google Fonts), độ đậm 400, 500, 600, 700. Cỡ chữ nội dung là 14px.

### Trang công khai

| Thành phần | Cỡ | Độ đậm |
|---|---|---|
| Tiêu đề trang danh sách, tra cứu | 34px; 44px từ 640px | 700 |
| Tiêu đề trang chi tiết | 32px; 44px từ 640px | 700 |
| Tiêu đề trang đăng nhập | 29px; 34px từ 640px | 700 |
| Tiêu đề danh sách | 23px | 700 |
| Tiêu đề thẻ, tiêu đề khối, học phí | 20px | 700 |
| Tên thương hiệu | 17px; 19px từ 640px | 700 |
| Mô tả trang | 16px | 400 |
| Nhãn trạng thái | 12px | 500 |

### Trang quản trị

| Thành phần | Cỡ | Độ đậm |
|---|---|---|
| Tiêu đề trang | 28px; 32px từ 640px | 700 |
| Số trên thẻ trạng thái phiếu | 27px | 700 |
| Số trên thẻ thống kê | 24px | 700 |
| Tiêu đề hộp thoại, bước tạo phiếu | 20px | 700 |
| Tiêu đề khối, tên thương hiệu | 18px | 700 |
| Tiêu đề bộ lọc | 16px | 700 |
| Mô tả trang | 15px | 400 |
| Nội dung chung | 14px | 400 |
| Nhãn trạng thái, chú thích | 12px | 600, 400 |

## 5. Khoảng cách và bố cục

### Trang công khai

| Phần | Giá trị |
|---|---|
| Thanh trên | Cao 69px; dưới 768px thì menu thu vào nút |
| Nội dung | Rộng tối đa 1200px; lề ngang 16px, 24px từ 640px |
| Khung đăng nhập | Rộng tối đa 900px, chia 2:3; dưới 768px ẩn phần minh họa |
| Bo góc | 8px |
| Viền, bóng | Viền 1px màu `line`; thẻ có bóng `0 2px 6px #142b4b06` |
| Vùng bấm, ô nhập | Cao 44px |
| Đệm thẻ | 18px |
| Đệm khối | 20px, 24px từ 640px |
| Lưới thẻ | 1 cột; 3 cột từ 768px; cách nhau 16px, 20px từ 1024px |
| Trang chi tiết lớp, tra cứu | 2 cột tỉ lệ 3:2 từ 768px |
| Khoảng cách giữa các khối | 20px |

Điểm đổi bố cục: 640px (`sm`), 768px (`md`), 1024px (`lg`).

### Trang quản trị

| Phần | Giá trị |
|---|---|
| Menu trái | Rộng 242px; dưới 1024px thì ẩn, mở bằng nút menu |
| Thanh trên | Cao 73px |
| Nội dung | Rộng tối đa 1540px; lề ngang 16px, 28px từ 640px |
| Bo góc | 8px; nhãn trạng thái và ảnh đại diện bo tròn |
| Viền | 1px màu `line`; khối nội dung không đổ bóng |
| Vùng bấm (nút, ô nhập) | Cao tối thiểu 44px |
| Đệm trong khối | 16px, 20px từ 640px |
| Khoảng cách trường trong biểu mẫu | 12 đến 16px |
| Khoảng cách giữa các khối | 20 đến 24px |
| Hộp thoại | Rộng tối đa 640px, cao tối đa 90% màn hình |
| Trang tạo phiếu | Rộng tối đa 768px |
| Trang cấu hình, đổi mật khẩu | Rộng tối đa 576px |

Điểm đổi bố cục là 640px (`sm`), 1024px (`lg`) và 1280px (`xl`). Dưới 1024px, bảng chuyển thành danh sách thẻ.

## 6. Thành phần dùng chung

Hai phần không dùng chung mã. `Icon` và thương hiệu có ở cả hai nhưng được viết riêng, bộ biểu tượng cũng khác nhau.

### Trang công khai (`cong-khai/src/App.tsx`)

| Thành phần | Mô tả |
|---|---|
| `Icon`, `Brand` | Biểu tượng SVG nét 1.7; logo quả địa cầu "Trung tâm ngoại ngữ", có cỡ nhỏ cho chân trang |
| `wrap`, `textButton`, `outlineButton` | Kiểu chung: khung nội dung, nút chữ, nút viền |
| `HeroArt` | Hình minh họa khối đầu trang, ẩn dưới 768px |
| `Filter` | Ô chọn có nhãn |
| `CourseCard` | Thẻ **lớp** (không phải khóa) |
| `CourseFacts`, `Schedule`, `Status`, `PriceRow` | Phần con của thẻ lớp: thông tin, lịch tuần 7 ô, trạng thái, học phí và số chỗ |
| `CurriculumCard`, `CurriculumFacts` | Thẻ **khóa học** và thông tin khóa |
| `RegistrationCheck` | Kiểm tra điều kiện và lớp thay thế |

Khối đầu trang, phân trang, trạng thái rỗng và nút chính bị viết lặp ở nhiều màn; nên tách thành thành phần khi lập trình.

### Trang quản trị

| Thành phần | File | Mô tả |
|---|---|---|
| `Button` | `ui.tsx` | 4 kiểu: `outline` (mặc định), `primary`, `ghost`, `danger`; có thể kèm biểu tượng |
| `IconButton` | `ui.tsx` | Nút chỉ có biểu tượng, 44 x 44px, có nhãn cho trình đọc màn hình |
| `Icon` | `ui.tsx` | Biểu tượng SVG nét 1.75, khung 24 x 24 |
| `Badge` | `ui.tsx` | Nhãn trạng thái có chấm tròn |
| `Field`, `Select`, `control` | `ui.tsx` | Nhãn kèm lỗi, ô chọn, kiểu chung của ô nhập |
| `Alert` | `ui.tsx` | Thông báo trong trang: thông tin hoặc lỗi |
| `Modal` | `ui.tsx` | Hộp thoại, tiêu đề cố định, đóng bằng Esc |
| `Details` | `ui.tsx` | Danh sách nhãn và giá trị, 2 cột từ 640px |
| `Table` | `ui.tsx` | Bảng kèm phân trang (mặc định 5 dòng), trạng thái rỗng, dạng thẻ trên màn hẹp |
| `Panel`, `Form`, `Input`, `TextArea` | `management.tsx` | Khối có tiêu đề và nút; biểu mẫu; ô nhập có nhãn |
| `History` | `management.tsx` | Bảng phiếu trong chi tiết lớp và học viên |
| `Brand`, `NavLink` | `App.tsx` | Logo "Lingua Center"; mục menu |

Thông báo nổi ở góc dưới bên phải, tự ẩn sau 3,4 giây. Thành phần này viết trực tiếp trong `App.tsx`.

## 7. Khác biệt với API cần lưu ý khi lập trình

`docs/openapi.yaml` vẫn là chuẩn. Bản thiết kế khác ở các điểm sau:

### Trang công khai

| Điểm | Thiết kế | API |
|---|---|---|
| Khóa khi tra cứu sai (API-32) | Sau 5 lần, 15 phút | Mặc định 3 lần sai trong 15 phút, trả 429 `TOO_MANY_ATTEMPTS`. **Đã chốt: theo API, 3 lần** |
| SĐT tra cứu | Cho nhập khoảng trắng, dấu chấm, gạch ngang | Chỉ nhận `0` hoặc `+84` kèm 9 chữ số; giao diện phải bỏ ký tự thừa trước khi gửi |
| Địa chỉ trang chi tiết | Theo mã lớp, mã khóa | API-28 và API-30 nhận `id` số |
| Ngày khai giảng | Luôn ghi "Chưa công bố" | `startDate` luôn có |
| Thứ trong tuần | 0 đến 6 | 2 đến 8, 8 là Chủ nhật |
| Lọc lớp theo khóa | Danh sách lấy từ các lớp | API-29 lọc theo `courseId`; danh sách khóa lấy từ API-27 |
| Tên ngôn ngữ, chương trình, trình độ của khóa | Có sẵn trong khóa | API-27 và API-28 trả `programId`, `levelId`; tên lấy từ API-07 |
| "Phiếu giữ chỗ có hiệu lực 48 giờ" | Ghi cố định | Theo cấu hình `hold_hours`, mặc định 48 |

### Trang quản trị

| Điểm | Thiết kế | API |
|---|---|---|
| Trạng thái, nguồn, hình thức | Chữ tiếng Việt | Mã, ví dụ `HOLD`, `OPEN`, `AGENT`, `OFFLINE` |
| "Đủ chỗ" | Như một trạng thái lớp | Suy ra từ `isFull`; trạng thái vẫn là `OPEN` |
| Khóa chính | Dùng mã lớp, mã khóa, mã phiếu | `id` số; mã nằm ở `code` |
| Trình độ học viên | 4 mức chữ cố định | `declaredLevelId`, lấy từ danh mục trình độ |
| SĐT, email giáo viên | Bắt buộc | Không bắt buộc |
| Phân trang | 5 dòng, xử lý ở trình duyệt | `page`, `limit`, mặc định 20 dòng |
| Trùng lịch giáo viên | Chỉ xét thứ và giờ | Xét cả khoảng ngày học |

## 8. Điểm chưa thống nhất giữa hai file thiết kế

- **Tên thương hiệu:** trang công khai ghi "Trung tâm ngoại ngữ", trang quản trị ghi "Lingua Center"; logo cũng khác nhau. **Đã chốt: dùng tên và logo "Trung tâm ngoại ngữ" cho cả hai.**
- **Màu:** `ink`, `muted` và màu trạng thái lệch nhau một chút.
- **Nhãn trạng thái:** trang công khai bo góc 8px, trang quản trị bo tròn.
- **Phân trang:** công khai 6 khóa mỗi trang, quản trị 5 dòng mỗi trang.
