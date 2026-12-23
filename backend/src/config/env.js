// Đọc cấu hình từ biến môi trường (.env). Chạy dev: npm run dev (tự nạp .env nếu có).
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));

export const env = {
  port: num(process.env.PORT, 8080),
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://ttnn:ttnn@localhost:5432/ttnn',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-change-me-dev-only-change-me',
  jwtExpiresHours: num(process.env.JWT_EXPIRES_HOURS, 8),
  agentApiKey: process.env.AGENT_API_KEY ?? 'dev-agent-key',
  agentServiceUrl: process.env.AGENT_SERVICE_URL ?? 'http://localhost:8000',
  corsOrigins: (process.env.CORS_ALLOWED_ORIGINS ?? 'http://localhost:4200').split(',').map((s) => s.trim()),
  openapiPath: process.env.OPENAPI_PATH ?? '../docs/openapi.yaml',
  lookupMaxAttempts: num(process.env.LOOKUP_MAX_ATTEMPTS, 3), // BR-07
  lookupWindowMinutes: num(process.env.LOOKUP_WINDOW_MINUTES, 15),
  expireHoldsCron: process.env.EXPIRE_HOLDS_CRON ?? '*/5 * * * *', // FR-11: mỗi 5 phút
  enableScheduler: (process.env.ENABLE_SCHEDULER ?? 'true') === 'true',
};
