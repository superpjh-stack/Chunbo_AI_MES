require('dotenv').config();
const app = require('./app');
const { testConnection } = require('./config/database');
const { connectRedis } = require('./config/redis');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 3000;

const REQUIRED_ENV = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'DB_HOST', 'DB_NAME', 'DB_USER'];
for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    console.error(`[FATAL] 필수 환경변수 누락: ${key}`);
    process.exit(1);
  }
}

async function start() {
  try {
    await testConnection();
    logger.info('PostgreSQL connected');

    try {
      await connectRedis();
    } catch (redisErr) {
      logger.warn('Redis unavailable — refresh tokens disabled (dev mode):', redisErr.message);
    }

    app.listen(PORT, () => {
      logger.info(`MES API server running on port ${PORT} [${process.env.NODE_ENV}]`);
    });
  } catch (err) {
    logger.error('Server startup failed:', err);
    process.exit(1);
  }
}

start();
