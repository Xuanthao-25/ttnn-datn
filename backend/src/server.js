import { createApp } from './app.js';
import { env } from './config/env.js';
import { startExpireHoldsJob } from './jobs/expireHolds.js';

createApp().listen(env.port, () => console.log(`Backend chạy tại http://localhost:${env.port}/api/v1`));
if (env.enableScheduler) startExpireHoldsJob();
