# Hệ thống quản lý khóa học, tư vấn và đăng ký học tại trung tâm ngoại ngữ

## 1. Công nghệ

| Thành phần (sơ đồ UML) | Công nghệ | Làm ở tuần |
|---|---|---|
| CSDL | PostgreSQL 16; script SQL chạy bằng Flyway (container có sẵn) | Đã có |
| Backend | Node.js 22, Express 5, `pg`, zod, jsonwebtoken, bcryptjs, node-cron, swagger-ui-express | 5–6 |
| Frontend | Angular + Angular Material | 6 (khung chat: 8) |
| AI Agent Service | Node.js 22, Express, thư viện `openai` (Responses API, function calling), zod | 7–8 |
| LLM | OpenAI, model chọn qua `OPENAI_MODEL` | 8 |
| Kiểm thử | `node --test` + supertest, Swagger UI (`/api/v1/docs`), Postman nhập `docs/openapi.yaml` | 5–9 |
| Triển khai | Docker Compose | 10 |

## 2. Cấu trúc thư mục

```
ttnn/
├── docker-compose.yml          # db, migrate, adminer; backend, agent, frontend (profile app)
├── .env.example                # biến môi trường mẫu (chép thành .env)
├── database/
│   ├── migrations/V1__init_schema.sql     # 14 bảng + view v_class_seats
│   └── seed/V1_1__sample_data.sql         # dữ liệu mẫu nhỏ (chỉ dev)
├── docs/openapi.yaml           # 53 API
├── backend/                    # Node.js + Express, cổng 8080, tiền tố /api/v1
│   └── src/
│       ├── server.js, app.js
│       ├── config/  db/  middlewares/  common/  jobs/
│       └── modules/<tên>/<tên>.routes.js | .service.js | .repository.js
├── frontend/                   # Angular, cổng 4200 (tạo ở Tuần 6 bằng ng new)
│   └── src/app/
│       ├── core/               # api.service, auth.service, auth.interceptor, auth.guard
│       ├── public/             # khóa học, lớp, tra cứu phiếu
│       ├── admin/              # đăng nhập, layout, các trang quản lý
│       └── chat/               # khung chat (Tuần 8)
└── agent-service/              # Node.js + OpenAI, cổng 8000 (tạo ở Tuần 7)
    └── src/
        ├── server.js           # nhận tin nhắn từ Chat Gateway của Backend
        ├── orchestrator.js     # vòng lặp LLM - tool, tối đa 5 vòng
        ├── llm/openai.js       # gọi OpenAI
        ├── tools/              # 6 tools: tim_khoa_hoc ... chuyen_nhan_vien
        ├── guardrails.js       # G1..G5
        ├── backendClient.js    # gọi /agent/* kèm X-Agent-Key
        └── prompts/system_prompt.md
```

Quy tắc chung: mọi quy tắc nghiệp vụ nằm ở `service` của Backend. Frontend và Agent chỉ gọi API của Backend, không kết nối CSDL. Khóa OpenAI chỉ nằm ở Agent Service.

## 3. Chạy CSDL

```bash
cp .env.example .env          # Windows: copy .env.example .env  -> rồi đổi mật khẩu, khóa
docker compose up -d          # db + migrate + adminer
docker compose logs migrate   # phải thấy "Successfully applied 2 migrations"
```

Adminer: http://localhost:8081 — System: PostgreSQL, Server: `db`, user/mật khẩu theo `.env`.
Adminer hiện 15 bảng + 1 view: 14 bảng của hệ thống, `flyway_schema_history` (Flyway tự tạo để ghi script đã chạy, không xóa) và view `v_class_seats`.

Tài khoản dev: `admin@trungtam.local / Admin@123` (QTV), `staff@trungtam.local / Staff@123` (NV).

## 4. Chạy khi phát triển

```bash
# Backend
cd backend
npm install
# tạo backend/.env:
#   DATABASE_URL=postgres://ttnn:<mật khẩu>@localhost:5432/ttnn
#   JWT_SECRET=<giống .env ở ngoài>
#   CORS_ALLOWED_ORIGINS=http://localhost:4200
npm run dev                   # http://localhost:8080/api/v1/health/db ; Swagger: /api/v1/docs

# Frontend (Tuần 6, cửa sổ khác)
cd frontend
ng serve                      # http://localhost:4200

# Agent (Tuần 7–8, cửa sổ khác)
cd agent-service
npm start                     # http://localhost:8000
```

## 5. Dockerfile cần tạo khi triển khai (Tuần 10)

`agent-service/Dockerfile`:
```dockerfile
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production TZ=Asia/Ho_Chi_Minh
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
EXPOSE 8000
CMD ["node", "src/server.js"]
```

`frontend/Dockerfile` (kiểm tra tên thư mục trong `dist/` sau khi chạy `ng build`; bản Angular mới là `dist/frontend/browser`):
```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx ng build

FROM nginx:1.27-alpine
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

`frontend/nginx.conf`:
```nginx
server {
  listen 80;
  root /usr/share/nginx/html;
  location / { try_files $uri $uri/ /index.html; }
}
```

Chạy cả hệ thống: `docker compose --profile app up -d --build`, rồi mở http://localhost:4200.
