const axios = require('axios');
const { pool } = require('../config/database');
const { success, paginated, error } = require('../utils/response');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

const AI_URL = process.env.AI_SERVER_URL || 'http://localhost:8000';
const AI_TIMEOUT = parseInt(process.env.AI_SERVER_TIMEOUT) || 30000;

function aiClient() {
  return axios.create({ baseURL: AI_URL, timeout: AI_TIMEOUT });
}

async function chat(req, res, next) {
  try {
    const { message, sessionId, context } = req.body;
    const startTime = Date.now();

    // MES DB에서 관련 컨텍스트 조회 (RAG용 사전 데이터 조합)
    const mesContext = await buildMesContext(context);

    let aiResponse;
    try {
      const resp = await aiClient().post('/v1/chat', {
        message,
        sessionId,
        userId: req.user.sub,
        userRole: req.user.role,
        mesContext,
      });
      aiResponse = resp.data;
    } catch (aiErr) {
      // AI 서버 미연결 시 fallback
      aiResponse = {
        response: `[AI 서버 연결 대기 중] 질문: "${message}" — AI 서버가 준비되면 정확한 답변을 제공합니다.`,
        sources: [],
        suggestedActions: [],
      };
    }

    const elapsed = (Date.now() - startTime) / 1000;

    // 대화 이력 저장
    await pool.query(
      `INSERT INTO ai_query_log (session_id, role, content, user_id) VALUES (?, 'USER', ?, ?)`,
      [sessionId, message, req.user.sub]
    );
    const [assistantMsgResult] = await pool.query(
      `INSERT INTO ai_query_log (session_id, role, content, user_id, response_time_sec, sources_json)
       VALUES (?, 'ASSISTANT', ?, ?, ?, ?) RETURNING log_id AS id`,
      [sessionId, aiResponse.response, req.user.sub, elapsed, JSON.stringify(aiResponse.sources || [])]
    );

    return success(res, {
      messageId: assistantMsgResult.insertId,
      sessionId,
      response: aiResponse.response,
      sources: aiResponse.sources || [],
      suggestedActions: aiResponse.suggestedActions || [],
      responseTime: elapsed,
      createdAt: new Date().toISOString(),
    });
  } catch (err) { next(err); }
}

async function chatHistory(req, res, next) {
  try {
    const { sessionId, page, limit, offset } = { ...parsePagination(req.query), ...req.query };
    const { page: p, limit: l, offset: o } = parsePagination(req.query);

    let where = 'WHERE 1=1';
    const params = [];

    if (req.user.role !== 'ADMIN') {
      where += ' AND user_id = ?';
      params.push(req.user.sub);
    }
    if (sessionId) { where += ' AND session_id = ?'; params.push(sessionId); }

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM ai_query_log ${where}`, params
    );
    const [messages] = await pool.query(
      `SELECT log_id AS id, role, content, created_at AS createdAt
       FROM ai_query_log ${where} ORDER BY created_at ASC LIMIT ? OFFSET ?`,
      [...params, l, o]
    );

    return success(res, { sessionId: sessionId || null, messages });
  } catch (err) { next(err); }
}

async function saltingRecommend(req, res, next) {
  try {
    const { rawMaterialId, rawMaterialName, qty, unit, freshness, initialTemp, targetProduct, season, humidity } = req.body;

    let aiData;
    try {
      const resp = await aiClient().post('/v1/salting/recommend', {
        rawMaterialId, qty, unit, freshness, initialTemp, targetProduct, season, humidity,
      });
      aiData = resp.data;
    } catch {
      // AI 서버 미연결 시 기준값 반환
      aiData = {
        recommendation: {
          saltConcentration: { value: 20.0, unit: '%', confidence: 0.80 },
          temperature: { value: 4.0, unit: '°C', confidence: 0.85 },
          duration: { value: 72, unit: '시간', confidence: 0.80 },
        },
        basis: '공정 기준서 기본값 적용 (AI 서버 준비 중)',
        similarCases: [],
        warnings: ['AI 서버 연결 전 — 기준서 값으로 대체됨'],
        generatedAt: new Date().toISOString(),
      };
    }

    // 추천 이력 저장
    await pool.query(
      `INSERT INTO salting_ai_recommendation
       (raw_material_id, input_qty, input_unit, freshness, initial_temp, target_product_id,
        recommended_salt_conc, recommended_temp, recommended_duration, confidence_score, basis, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [rawMaterialId, qty, unit || 'kg', freshness || null, initialTemp || null,
       targetProduct || null,
       aiData.recommendation.saltConcentration.value,
       aiData.recommendation.temperature.value,
       aiData.recommendation.duration.value,
       Math.min(...[
         aiData.recommendation.saltConcentration.confidence,
         aiData.recommendation.temperature.confidence,
         aiData.recommendation.duration.confidence,
       ]),
       aiData.basis,
       req.user.sub]
    );

    return success(res, aiData);
  } catch (err) { next(err); }
}

async function saltingHistory(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { rawMaterialId, dateFrom, dateTo } = req.query;

    let where = 'WHERE r.is_deleted = 0';
    const params = [];
    if (rawMaterialId) { where += ' AND r.raw_material_id = ?'; params.push(rawMaterialId); }
    if (dateFrom) { where += ' AND r.created_at::date >= ?'; params.push(dateFrom); }
    if (dateTo)   { where += ' AND r.created_at::date <= ?'; params.push(dateTo); }

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM salting_ai_recommendation r ${where}`, params
    );
    const [rows] = await pool.query(
      `SELECT r.rec_id AS id, rm.material_name AS rawMaterialName,
              r.input_qty::float AS qty, r.input_unit AS unit,
              r.freshness, r.initial_temp::float AS initialTemp,
              r.recommended_salt_conc::float AS saltConc,
              r.recommended_temp::float AS temp,
              r.recommended_duration::float AS duration,
              r.confidence_score::float AS confidence,
              r.basis, r.created_at AS createdAt
       FROM salting_ai_recommendation r
       LEFT JOIN raw_material_master rm ON r.raw_material_id = rm.material_id
       ${where} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return paginated(res, rows, buildPaginationMeta(page, limit, total));
  } catch (err) { next(err); }
}

async function buildMesContext(context) {
  if (!context) return {};
  const result = {};
  try {
    if (context.selectedLotId) {
      const [[lot]] = await pool.query(
        `SELECT l.lot_no, l.status, l.current_qty, l.unit,
                rm.material_name, s.supplier_name, l.incoming_date
         FROM lot_master l
         LEFT JOIN raw_material_master rm ON l.material_id = rm.material_id
         LEFT JOIN supplier_master s ON l.supplier_id = s.supplier_id
         WHERE l.lot_id = ?`, [context.selectedLotId]
      );
      if (lot) result.lot = lot;
    }
    result.currentPage = context.currentPage || null;
  } catch { /* context 조회 실패 시 무시 */ }
  return result;
}

module.exports = { chat, chatHistory, saltingRecommend, saltingHistory };
