# Hệ thống quản lý khóa học, tư vấn và đăng ký học tại trung tâm ngoại ngữ

Khung dự án chuẩn bị cho Tuần 5 (xây dựng Backend). Đã có: script CSDL, dữ liệu mẫu, Docker Compose, đặc tả OpenAPI 53 API. Đã có khung code chạy được: Backend Node.js (kiểm tra sức khỏe, định dạng lỗi chung, chuẩn hóa SĐT, sinh mã phiếu, job hết hạn phiếu, đăng nhập JWT API-01..03) và Frontend React (trang công khai, đăng nhập, khung trang quản trị). Các API nghiệp vụ còn lại viết từ Tuần 5.

## 1. Công nghệ

| Thành phần (sơ đồ UML) | Công nghệ | Lý do chọn |
|---|---|---|
| Backend | Node.js 20, Express 5, node-postgres (`pg`), zod, jsonwebtoken, bcryptjs, node-cron, swagger-ui-express | Express 5 tự bắt lỗi của hàm async; `pg` viết SQL trực tiếp nên khóa dòng `FOR UPDATE` và giao dịch rõ ràng (NFR-08); node-cron chạy Scheduled Worker (FR-11) |
| CSDL | PostgreSQL 16; script SQL chạy bằng Flyway (container có sẵn) | `SELECT ... FOR UPDATE`, JSONB cho nhật ký tool |
| Frontend | React 18, Vite, React Router, Ant Design, axios | Bảng, form, phân trang có sẵn cho trang quản trị; giao diện tiếng Việt |
| AI Agent Service | Python 3.12, FastAPI, httpx, Pydantic (giữ nguyên) | Thư viện LLM và tool calling đầy đủ nhất ở Python |
| LLM | Một nhà cung cấp có tool calling | Chọn qua `LLM_PROVIDER` trong `.env` |
| Kiểm thử | `node --test` + supertest; Swagger UI tại `/api/v1/docs`; Postman nhập `docs/openapi.yaml` | Dùng lại ở Tuần 9 |

## 2. Cấu trúc thư mục

```
ttnn/
├── docker-compose.yml          # db, migrate (Flyway), adminer; backend, agent, frontend (profile app)
├── .env.example
├── database/
│   ├── migrations/V1__init_schema.sql     # 14 bảng + view v_class_seats
│   └── seed/V1_1__sample_data.sql         # dữ liệu mẫu nhỏ (chỉ dev)
├── docs/openapi.yaml           # 53 API, Backend hiển thị bằng Swagger UI
├── backend/                    # Node.js + Express, cổng 8080, tiền tố /api/v1
│   ├── package.json, Dockerfile
│   ├── src/
│   │   ├── server.js           # khởi động server + job hết hạn phiếu
│   │   ├── app.js              # middleware, gắn router, Swagger, xử lý lỗi
│   │   ├── config/env.js
│   │   ├── db/pool.js          # pool kết nối, withTransaction()
│   │   ├── common/             # errors.js (mã lỗi), phone.js, registrationCode.js, validate.js (zod)
│   │   ├── middlewares/auth.js # requireStaff, requireAdmin, requireAgentKey
│   │   ├── modules/            # mỗi module: <tên>.routes.js, <tên>.service.js, <tên>.repository.js
│   │   │   └── auth/           # ĐÃ LÀM MẪU: API-01..03
│   │   └── jobs/expireHolds.js # HOLD quá hạn -> EXPIRED (FR-11)
│   └── tests/core.test.js
├── frontend/                   # React + Vite, cổng 5173
│   ├── package.json, vite.config.js, Dockerfile, nginx.conf
│   └── src/
│       ├── main.jsx, App.jsx   # định tuyến trang công khai và trang quản trị
│       ├── api/client.js       # axios gọi Backend, tự gắn JWT
│       ├── auth/AuthContext.jsx
│       ├── routes/RequireAuth.jsx       # chặn trang quản trị theo vai trò
│       ├── components/layout/  # PublicLayout, AdminLayout (menu theo vai trò)
│       ├── components/chat/ChatWidget.jsx
│       └── pages/public/, pages/admin/  # đã có: trang chủ, tra cứu, đăng nhập, tổng quan
└── agent-service/              # Python FastAPI, cổng 8000
    └── app/ api/ orchestrator/ tools/ guardrails/ llm/ clients/ prompts/system_prompt.md
```

Quy tắc phân lớp Backend: `routes` chỉ kiểm tra quyền và dữ liệu vào; mọi quy tắc BR nằm ở `service`; `repository` chỉ chứa câu SQL. Router cho Web và router `/agent/*` gọi chung `registrations.service.js`, nên cùng quy tắc (đúng sơ đồ tích hợp Tuần 4). Module `auth` đã làm đủ 3 lớp, dùng làm mẫu cho các module còn lại.

Các module cần tạo trong `backend/src/modules/`:

| Module | API |
|---|---|
| auth (đã có) | API-01..03 |
| accounts | API-04..06 |
| catalog | API-07..09 |
| courses | API-10..13 |
| teachers | API-14..16 |
| classes | API-17..22 |
| students | API-23..26 |
| public | API-27..30, API-32 |
| registrations | API-31, API-33..37 |
| chat | API-38..40 |
| conversations | API-41..43 |
| settings, stats | API-44..46 |
| agent | API-47..53 |

## 3. Chạy CSDL ngay

```bash
cp .env.example .env          # rồi đổi mật khẩu, khóa
docker compose up -d          # db + migrate + adminer
docker compose logs migrate   # phải thấy "Successfully applied 2 migrations"
```

Xem CSDL: http://localhost:8081 (Adminer) — System: PostgreSQL, Server: `db`, user/mật khẩu theo `.env`.

Tài khoản dev trong dữ liệu mẫu: `admin@trungtam.local / Admin@123` (ADMIN), `staff@trungtam.local / Staff@123` (STAFF). Chỉ dùng khi phát triển.

Dữ liệu mẫu có sẵn để thử 3 kịch bản:

| Lớp | Sĩ số | Đã chiếm | Dùng để thử |
|---|---|---|---|
| HSK2-T246-18 | 3 | 3 | Kịch bản 2: lớp đủ sĩ số, gợi ý lớp HSK2-T357-20 |
| EN-A2-T246-20 | 2 | 1 | Hai người cùng đặt chỗ cuối (NFR-08) |
| HSK1-T246-18 | 20 | 0 | Có 1 phiếu HOLD đã quá hạn: không được tính chiếm chỗ (BR-09) |
| EN-A2-CN-09, ZHBIZ-T7-18 | | | Lớp UPCOMING / CLOSED và khóa ẩn: Agent không được tư vấn (BR-01) |

Kiểm tra nhanh số chỗ: `SELECT * FROM v_class_seats;`

## 4. Chạy code khi phát triển

```bash
# Backend
cd backend
npm install
# tạo file backend/.env có các dòng:
#   DATABASE_URL=postgres://ttnn:<mật khẩu>@localhost:5432/ttnn
#   JWT_SECRET=<chuỗi ngẫu nhiên>
npm run dev            # http://localhost:8080/api/v1/health/db, Swagger: /api/v1/docs
npm test               # 4 test mẫu

# Frontend (cửa sổ khác)
cd frontend
npm install
npm run dev            # http://localhost:5173 ; trang quản trị: /admin (đăng nhập bằng tài khoản dev)
```

## 5. Thứ tự làm Tuần 5–6 (gợi ý)

1. Chép mẫu module `auth` để làm accounts, catalog, courses, teachers, classes, students (API-04..26).
2. Tuần 6: public, registrations (API-27..37). Hàm tạo phiếu dùng `withTransaction()` và `SELECT ... FOR UPDATE` trên dòng lớp; thử 2 người cùng đặt chỗ cuối ở lớp EN-A2-T246-20.
3. Frontend: trang danh sách khóa, lớp (API-27, 29), tra cứu (API-32), các trang quản trị theo menu đã có.
