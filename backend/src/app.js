require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./utils/logger');

const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(morgan('combined', { stream: { write: (msg) => logger.info(msg.trim()) } }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use('/api/v1', routes);

app.get('/', (req, res) => res.send(`<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Chunbo AI MES</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', sans-serif; background: #0f172a; color: #e2e8f0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 40px 48px; text-align: center; max-width: 480px; width: 100%; }
    .badge { display: inline-block; background: #22c55e22; color: #22c55e; border: 1px solid #22c55e55; border-radius: 20px; padding: 4px 14px; font-size: 13px; margin-bottom: 20px; }
    h1 { font-size: 26px; font-weight: 700; margin-bottom: 8px; }
    p { color: #94a3b8; font-size: 14px; margin-bottom: 28px; }
    .links { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
    a { background: #334155; color: #cbd5e1; text-decoration: none; padding: 8px 20px; border-radius: 8px; font-size: 13px; transition: background 0.2s; }
    a:hover { background: #475569; }
    a.primary { background: #3b82f6; color: #fff; }
    a.primary:hover { background: #2563eb; }
    .version { color: #475569; font-size: 12px; margin-top: 24px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">● 서버 정상 운영 중</div>
    <h1>천보수산 AI MES</h1>
    <p>스마트공장 제조실행 시스템 API 서버</p>
    <div class="links">
      <a class="primary" href="/health">Health Check</a>
      <a href="/api/v1">API v1</a>
    </div>
    <div class="version">v1.0.0 · ${process.env.NODE_ENV}</div>
  </div>
</body>
</html>`));
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'chunbo-mes', timestamp: new Date().toISOString() }));

app.use(errorHandler);

module.exports = app;
