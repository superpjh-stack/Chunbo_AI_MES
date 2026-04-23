/**
 * DB/Redis 연결 상태 빠른 확인 스크립트.
 * 실행: node backend/check-connection.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const { pool } = require('./src/config/database');
const { createClient } = require('redis');

async function checkMySQL() {
  const conn = await pool.getConnection();
  const [[{ version }]] = await conn.query('SELECT VERSION() AS version');
  conn.release();
  await pool.end();
  return version;
}

async function checkRedis() {
  const client = createClient({
    socket: { host: process.env.REDIS_HOST || 'localhost', port: parseInt(process.env.REDIS_PORT) || 6379 },
    password: process.env.REDIS_PASSWORD || undefined,
  });
  await client.connect();
  const pong = await client.ping();
  await client.quit();
  return pong;
}

async function checkAI() {
  const axios = require('axios');
  const url = `${process.env.AI_SERVER_URL || 'http://localhost:8000'}/health`;
  const { data } = await axios.get(url, { timeout: 3000 });
  return data;
}

(async () => {
  console.log('\n── 천보수산 MES 연결 상태 확인 ──────────────────────');

  // MySQL
  try {
    const v = await checkMySQL();
    console.log(`✅ MySQL    : 연결 OK (${v})`);
  } catch (e) {
    console.error(`❌ MySQL    : 연결 실패 — ${e.message}`);
  }

  // Redis
  try {
    const pong = await checkRedis();
    console.log(`✅ Redis    : 연결 OK (${pong})`);
  } catch (e) {
    console.error(`❌ Redis    : 연결 실패 — ${e.message}`);
  }

  // AI Server
  try {
    const r = await checkAI();
    console.log(`✅ AI 서버  : 연결 OK (${JSON.stringify(r)})`);
  } catch (e) {
    console.error(`⚠️  AI 서버  : 미연결 (정상 — Docker 기동 전) — ${e.message}`);
  }

  console.log('────────────────────────────────────────────────────\n');
  process.exit(0);
})();
