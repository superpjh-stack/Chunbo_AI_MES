const { createClient } = require('redis');
const logger = require('../utils/logger');

const client = createClient({
  socket: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT) || 6379,
    connectTimeout: 2000,
    reconnectStrategy: (retries) => (retries >= 1 ? false : 500),
  },
  password: process.env.REDIS_PASSWORD || undefined,
});

let _redisErrorLogged = false;
client.on('error', (err) => {
  if (!_redisErrorLogged) {
    logger.warn('Redis not available:', err.message);
    _redisErrorLogged = true;
  }
});

async function connectRedis() {
  await client.connect();
  logger.info('Redis connected');
}

module.exports = { client: client, connectRedis };
