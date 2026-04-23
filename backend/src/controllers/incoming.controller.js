const { pool } = require('../config/database');
const { success, created, paginated, notFound, error } = require('../utils/response');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { generateLotNo, generatePlanNo, generateInspectionNo } = require('../utils/lotNumber');

// ── 입고 계획 ──────────────────────────────────────────────────────────────────

async function listPlans(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { dateFrom, dateTo, status, supplierId } = req.query;

    let where = 'WHERE p.is_deleted = 0';
    const params = [];
    if (dateFrom) { where += ' AND p.planned_date >= ?'; params.push(dateFrom); }
    if (dateTo)   { where += ' AND p.planned_date <= ?'; params.push(dateTo); }
    if (status)   { where += ' AND p.status = ?'; params.push(status); }
    if (supplierId) { where += ' AND p.supplier_id = ?'; params.push(supplierId); }

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM incoming_plan p ${where}`, params
    );
    const [rows] = await pool.query(
      `SELECT p.plan_id AS id, p.plan_no AS planNo,
              rm.material_name AS rawMaterialName,
              s.supplier_name AS supplierName,
              p.planned_date::text AS plannedDate, p.planned_qty::float AS plannedQty,
              p.unit, p.status, p.created_at AS createdAt
       FROM incoming_plan p
       LEFT JOIN raw_material_master rm ON p.raw_material_id = rm.material_id
       LEFT JOIN supplier_master s ON p.supplier_id = s.supplier_id
       ${where} ORDER BY p.planned_date DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return paginated(res, rows, buildPaginationMeta(page, limit, total));
  } catch (err) { next(err); }
}

async function createPlan(req, res, next) {
  try {
    const { rawMaterialId, supplierId, plannedDate, plannedQty, unit, vehicleNo, memo } = req.body;
    const planNo = await generatePlanNo();

    const [result] = await pool.query(
      `INSERT INTO incoming_plan
       (plan_no, raw_material_id, supplier_id, planned_date, planned_qty, unit, vehicle_no, memo, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PLANNED', ?) RETURNING plan_id AS id`,
      [planNo, rawMaterialId, supplierId, plannedDate, plannedQty, unit || 'kg', vehicleNo || null, memo || null, req.user.sub]
    );

    const [[rm]] = await pool.query(`SELECT material_name FROM raw_material_master WHERE material_id = ?`, [rawMaterialId]);
    const [[sup]] = await pool.query(`SELECT supplier_name FROM supplier_master WHERE supplier_id = ?`, [supplierId]);

    return created(res, {
      id: result.insertId, planNo,
      rawMaterialId, rawMaterialName: rm?.material_name,
      supplierId, supplierName: sup?.supplier_name,
      plannedDate, plannedQty, unit: unit || 'kg',
      status: 'PLANNED', createdAt: new Date().toISOString(),
    }, '입고 계획이 등록되었습니다.');
  } catch (err) { next(err); }
}

async function startPlan(req, res, next) {
  try {
    const { planId } = req.params;
    const { actualArrivalTime, driverName, vehicleNo } = req.body;

    const [[plan]] = await pool.query(
      `SELECT plan_id, status FROM incoming_plan WHERE plan_id = ? AND is_deleted = 0`, [planId]
    );
    if (!plan) return notFound(res, '입고 계획을 찾을 수 없습니다.');
    if (plan.status !== 'PLANNED') {
      return error(res, 'INCOMING_002', '이미 시작되었거나 완료된 입고 계획입니다.', null, 409);
    }

    const inspectionNo = await generateInspectionNo();
    const arrivalTime = actualArrivalTime ? new Date(actualArrivalTime) : new Date();

    await pool.query(
      `UPDATE incoming_plan SET status = 'IN_PROGRESS', actual_arrival_time = ?, driver_name = ?, vehicle_no = COALESCE(?, vehicle_no)
       WHERE plan_id = ?`,
      [arrivalTime, driverName || null, vehicleNo || null, planId]
    );

    const [insResult] = await pool.query(
      `INSERT INTO incoming_inspection (inspection_no, plan_id, status, created_by)
       VALUES (?, ?, 'PENDING', ?) RETURNING inspection_id AS id`,
      [inspectionNo, planId, req.user.sub]
    );

    return success(res, {
      planId, status: 'IN_PROGRESS',
      startedAt: arrivalTime.toISOString(),
      inspectionId: insResult.insertId,
    }, '입고가 시작되었습니다.');
  } catch (err) { next(err); }
}

// ── 검수 ──────────────────────────────────────────────────────────────────────

async function createInspection(req, res, next) {
  try {
    const {
      planId, actualQty, unit, temperature, appearance, odor,
      packaging, freshness, pesticide, microbial, memo,
    } = req.body;

    const [[plan]] = await pool.query(
      `SELECT p.plan_id, p.raw_material_id, p.supplier_id
       FROM incoming_plan p WHERE p.plan_id = ? AND p.is_deleted = 0`, [planId]
    );
    if (!plan) return notFound(res, '입고 계획을 찾을 수 없습니다.');

    const [[existing]] = await pool.query(
      `SELECT inspection_id FROM incoming_inspection WHERE plan_id = ? AND is_deleted = 0 LIMIT 1`, [planId]
    );

    let inspectionId;
    if (existing) {
      await pool.query(
        `UPDATE incoming_inspection SET
         actual_qty = ?, unit = ?, temperature = ?, appearance = ?, odor = ?,
         packaging = ?, freshness = ?, pesticide_result = ?, microbial_result = ?,
         memo = ?, status = 'INSPECTING', inspector_id = ?
         WHERE inspection_id = ?`,
        [actualQty, unit || 'kg', temperature || null, appearance || null, odor || null,
         packaging || null, freshness || null, pesticide || null, microbial || null,
         memo || null, req.user.sub, existing.inspection_id]
      );
      inspectionId = existing.inspection_id;
    } else {
      const inspectionNo = await generateInspectionNo();
      const [result] = await pool.query(
        `INSERT INTO incoming_inspection
         (inspection_no, plan_id, actual_qty, unit, temperature, appearance, odor,
          packaging, freshness, pesticide_result, microbial_result, memo, status, inspector_id, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'INSPECTING', ?, ?) RETURNING inspection_id AS id`,
        [inspectionNo, planId, actualQty, unit || 'kg', temperature || null,
         appearance || null, odor || null, packaging || null, freshness || null,
         pesticide || null, microbial || null, memo || null, req.user.sub, req.user.sub]
      );
      inspectionId = result.insertId;
    }

    const [[insp]] = await pool.query(
      `SELECT inspection_id, inspection_no FROM incoming_inspection WHERE inspection_id = ?`, [inspectionId]
    );

    return created(res, {
      id: insp.inspection_id, inspectionNo: insp.inspection_no,
      planId, status: 'INSPECTING', overallResult: 'PENDING',
      createdAt: new Date().toISOString(),
    });
  } catch (err) { next(err); }
}

async function getPhotoUploadUrls(req, res, next) {
  try {
    const { id } = req.params;
    const { files } = req.body;

    if (!files || !Array.isArray(files) || !files.length) {
      return error(res, 'INCOMING_003', '업로드할 파일 정보가 없습니다.');
    }

    // S3 Presigned URL 생성 (AWS SDK 미연동 시 mock URL 반환)
    const AWS_REGION = process.env.AWS_REGION || 'ap-northeast-2';
    const S3_BUCKET = process.env.S3_BUCKET || 'chunbo-mes-files';

    const uploadUrls = files.map((f) => {
      const fileKey = `incoming/insp_${id}/${Date.now()}_${f.fileName}`;
      return {
        fileName: f.fileName,
        uploadUrl: `https://${S3_BUCKET}.s3.${AWS_REGION}.amazonaws.com/${fileKey}?X-Amz-Signature=MOCK`,
        fileKey,
        expiresIn: 300,
      };
    });

    // 파일 메타 DB 저장
    for (const u of uploadUrls) {
      await pool.query(
        `INSERT INTO inspection_photo (inspection_id, file_key, file_name, status, created_by)
         VALUES (?, ?, ?, 'PENDING', ?)
         ON CONFLICT (inspection_id, file_name) DO UPDATE SET file_key = EXCLUDED.file_key`,
        [id, u.fileKey, u.fileName, req.user.sub]
      );
    }

    return success(res, { uploadUrls }, '업로드 URL이 생성되었습니다. 5분 이내에 업로드하세요.');
  } catch (err) { next(err); }
}

async function completeInspection(req, res, next) {
  try {
    const { id } = req.params;
    const { overallResult, acceptedQty, rejectedQty, storageLocation, storageTemp, notes } = req.body;

    const [[insp]] = await pool.query(
      `SELECT i.inspection_id, i.plan_id, p.raw_material_id, p.supplier_id, p.planned_date
       FROM incoming_inspection i
       JOIN incoming_plan p ON i.plan_id = p.plan_id
       WHERE i.inspection_id = ? AND i.is_deleted = 0`, [id]
    );
    if (!insp) return notFound(res, '검수 정보를 찾을 수 없습니다.');

    const [[rm]] = await pool.query(
      `SELECT material_id, material_name, category,
              COALESCE(shelf_life_days, 365) AS shelf_life_days
       FROM raw_material_master WHERE material_id = ?`,
      [insp.raw_material_id]
    );

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      await conn.query(
        `UPDATE incoming_inspection SET
         overall_result = ?, accepted_qty = ?, rejected_qty = ?,
         storage_location = ?, storage_temp = ?, completion_notes = ?,
         status = 'COMPLETED', completed_at = NOW(), completed_by = ?
         WHERE inspection_id = ?`,
        [overallResult, acceptedQty, rejectedQty || 0, storageLocation || null,
         storageTemp || null, notes || null, req.user.sub, id]
      );

      await conn.query(
        `UPDATE incoming_plan SET status = 'COMPLETED' WHERE plan_id = ?`, [insp.plan_id]
      );

      let lotData = null;
      if (overallResult === 'PASS' || overallResult === 'CONDITIONAL') {
        // 카테고리 코드 매핑 (원료 category → LOT 코드)
        const catCodeMap = { FISH: 'GUL', SHELLFISH: 'GG', SALT: 'SALT', OTHER: 'ETC' };
        const catCode = catCodeMap[rm?.category] || 'ETC';
        const lotNo = await generateLotNo(catCode);

        // 유통기한: 입고일 + 원료 보관 가능일수
        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + (rm?.shelf_life_days || 365));
        const expiryDateStr = expiryDate.toISOString().slice(0, 10);

        const [lotResult] = await conn.query(
          `INSERT INTO lot_master
           (lot_no, lot_type, material_id, supplier_id, status, origin, incoming_date,
            initial_qty, current_qty, unit, expiry_date, created_by)
           VALUES (?, 'RAW', ?, ?, 'IN_STORAGE', NULL, CURRENT_DATE, ?, ?, 'kg', ?, ?) RETURNING lot_id AS id`,
          [lotNo, insp.raw_material_id, insp.supplier_id,
           acceptedQty, acceptedQty, expiryDateStr, req.user.sub]
        );

        // 재고 등록
        await conn.query(
          `INSERT INTO inventory
           (lot_id, inventory_type, item_type, item_id, quantity, unit, location, status, created_by)
           VALUES (?, 'RAW_MATERIAL', 'MATERIAL', ?, ?, 'kg', ?, 'STORED', ?)`,
          [lotResult.insertId, insp.raw_material_id, acceptedQty, storageLocation || '미지정', req.user.sub]
        );

        const [[sup]] = await conn.query(`SELECT supplier_name FROM supplier_master WHERE supplier_id = ?`, [insp.supplier_id]);

        const MES_BASE_URL = process.env.MES_BASE_URL || 'https://mes.chunbo.co.kr';
        lotData = {
          id: lotResult.insertId, lotNo,
          rawMaterialId: insp.raw_material_id, rawMaterialName: rm?.material_name,
          supplierId: insp.supplier_id, supplierName: sup?.supplier_name,
          qty: acceptedQty, unit: 'kg',
          receivedDate: new Date().toISOString().slice(0, 10),
          expiryDate: expiryDateStr,
          storageLocation: storageLocation || '미지정',
          status: 'IN_STORAGE',
          qrCode: `${MES_BASE_URL}/lots/${lotNo}`,
          createdAt: new Date().toISOString(),
        };
      }

      await conn.commit();

      return success(res, {
        inspectionId: id, status: 'COMPLETED', overallResult, lot: lotData,
      }, lotData ? '검수가 완료되었습니다. LOT이 자동 생성되었습니다.' : '검수가 완료되었습니다. (불합격 처리)');
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) { next(err); }
}

// ── LOT 조회 ──────────────────────────────────────────────────────────────────

async function listLots(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { dateFrom, dateTo, status, rawMaterialId } = req.query;

    let where = 'WHERE l.is_deleted = 0 AND l.lot_type = \'RAW\'';
    const params = [];
    if (dateFrom) { where += ' AND l.incoming_date >= ?'; params.push(dateFrom); }
    if (dateTo)   { where += ' AND l.incoming_date <= ?'; params.push(dateTo); }
    if (status)   { where += ' AND l.status = ?'; params.push(status); }
    if (rawMaterialId) { where += ' AND l.material_id = ?'; params.push(rawMaterialId); }

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM lot_master l ${where}`, params
    );
    const [rows] = await pool.query(
      `SELECT l.lot_id AS id, l.lot_no AS lotNo,
              rm.material_name AS rawMaterialName,
              s.supplier_name AS supplierName,
              l.initial_qty::float AS qty, l.current_qty::float AS remainQty,
              l.unit, l.incoming_date::text AS receivedDate, l.expiry_date::text AS expiryDate,
              l.status, l.grade,
              inv.location AS storageLocation
       FROM lot_master l
       LEFT JOIN raw_material_master rm ON l.material_id = rm.material_id
       LEFT JOIN supplier_master s ON l.supplier_id = s.supplier_id
       LEFT JOIN inventory inv ON l.lot_id = inv.lot_id AND inv.is_deleted = 0
       ${where} ORDER BY l.incoming_date DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return paginated(res, rows, buildPaginationMeta(page, limit, total));
  } catch (err) { next(err); }
}

async function getLot(req, res, next) {
  try {
    const { lotId } = req.params;
    const [[lot]] = await pool.query(
      `SELECT l.lot_id AS id, l.lot_no AS lotNo, l.lot_type, l.status, l.grade,
              l.initial_qty AS qty, l.current_qty AS remainQty, l.unit,
              l.incoming_date AS receivedDate, l.expiry_date AS expiryDate, l.memo,
              rm.material_name AS rawMaterialName, rm.material_code AS rawMaterialCode,
              s.supplier_name AS supplierName,
              inv.location AS storageLocation
       FROM lot_master l
       LEFT JOIN raw_material_master rm ON l.material_id = rm.material_id
       LEFT JOIN supplier_master s ON l.supplier_id = s.supplier_id
       LEFT JOIN inventory inv ON l.lot_id = inv.lot_id AND inv.is_deleted = 0
       WHERE l.lot_id = ? AND l.is_deleted = 0`, [lotId]
    );
    if (!lot) return notFound(res, 'LOT을 찾을 수 없습니다.');
    return success(res, lot);
  } catch (err) { next(err); }
}

async function traceLot(req, res, next) {
  try {
    const { lotId } = req.params;

    const [[lot]] = await pool.query(
      `SELECT l.lot_id, l.lot_no, l.status, l.lot_type, l.initial_qty, l.current_qty, l.unit,
              l.incoming_date, l.expiry_date, l.grade, l.origin,
              rm.material_name, rm.material_code,
              s.supplier_name, inv.location AS storageLocation
       FROM lot_master l
       LEFT JOIN raw_material_master rm ON l.material_id = rm.material_id
       LEFT JOIN supplier_master s ON l.supplier_id = s.supplier_id
       LEFT JOIN inventory inv ON l.lot_id = inv.lot_id AND inv.is_deleted = 0
       WHERE l.lot_id = ? AND l.is_deleted = 0`, [lotId]
    );
    if (!lot) return notFound(res, 'LOT을 찾을 수 없습니다.');

    // ① 입고 검수
    const [[inspection]] = await pool.query(
      `SELECT i.inspection_id AS id, i.inspection_no AS inspectionNo,
              i.accepted_qty AS acceptedQty, i.rejected_qty AS rejectedQty,
              i.overall_result AS result, i.temperature,
              i.storage_location AS storageLocation,
              i.completed_at AS completedAt,
              u.user_name AS inspectorName
       FROM incoming_inspection i
       LEFT JOIN \`user\` u ON i.inspector_id = u.user_id
       WHERE i.plan_id IN (
         SELECT plan_id FROM incoming_plan WHERE raw_material_id = (
           SELECT material_id FROM lot_master WHERE lot_id = ?
         )
       ) AND i.status = 'COMPLETED'
       ORDER BY i.completed_at DESC LIMIT 1`, [lotId]
    );

    // ② 작업지시서 목록 (공정 단계 기반)
    const [workOrders] = await pool.query(
      `SELECT wo_id AS id, wo_no AS woNo, wo_type AS type,
              planned_qty AS plannedQty, actual_qty AS actualQty,
              actual_start AS startedAt, actual_end AS completedAt,
              status
       FROM work_order
       WHERE lot_id = ? AND is_deleted = 0 ORDER BY actual_start ASC`, [lotId]
    );

    // ③ 염장 공정
    const [[salting]] = await pool.query(
      `SELECT sp.salting_id AS id, sp.start_dt AS startedAt, sp.end_dt AS completedAt,
              sp.fish_weight_kg AS inputQty, sp.weight_after_kg AS outputQty,
              sp.salt_ratio_pct AS saltConcentration,
              sp.water_temp_c AS temperature, sp.duration_hours AS durationHours,
              sp.final_salt_measure AS finalSaltMeasure,
              sp.quality_score AS qualityScore, sp.result,
              u.user_name AS workerName
       FROM salting_process sp
       LEFT JOIN \`user\` u ON sp.worker_id = u.user_id
       WHERE sp.lot_id = ? AND sp.is_deleted = 0
       ORDER BY sp.start_dt DESC LIMIT 1`, [lotId]
    );

    // ④ 세척 공정
    const [[washing]] = await pool.query(
      `SELECT wp.washing_id AS id, wp.start_dt AS startedAt, wp.end_dt AS completedAt,
              wp.fish_qty_kg AS inputQty, wp.water_temp_c AS waterTemp,
              wp.chlorine_ppm AS chlorinePpm, wp.ccp_compliant AS ccpCompliant,
              wp.result, u.user_name AS workerName
       FROM washing_process wp
       LEFT JOIN \`user\` u ON wp.worker_id = u.user_id
       WHERE wp.lot_id = ? AND wp.is_deleted = 0
       ORDER BY wp.start_dt DESC LIMIT 1`, [lotId]
    );

    // ⑤ 금속검출
    const [[metalDetect]] = await pool.query(
      `SELECT md.detect_id AS id, md.inspect_dt AS inspectedAt,
              md.inspected_qty AS inspectedQty, md.passed_qty AS passedQty,
              md.rejected_qty AS rejectedQty,
              md.fe_sensitivity_mm AS feSensitivity,
              md.sus_sensitivity_mm AS susSensitivity,
              md.result, u.user_name AS workerName
       FROM metal_detection_log md
       LEFT JOIN \`user\` u ON md.worker_id = u.user_id
       WHERE md.lot_id = ? AND md.is_deleted = 0
       ORDER BY md.inspect_dt DESC LIMIT 1`, [lotId]
    );

    // ⑥ 포장
    const [[packaging]] = await pool.query(
      `SELECT pr.packaging_id AS id, pr.packaging_no AS packagingNo,
              pr.packed_qty AS packedQty, pr.unit, pr.status,
              pr.created_at AS completedAt
       FROM packaging_result pr
       WHERE pr.lot_id = ? AND pr.is_deleted = 0
       ORDER BY pr.created_at DESC LIMIT 1`, [lotId]
    );

    // ⑦ 재고 이동 이력
    const [stockMovements] = await pool.query(
      `SELECT t.transaction_id AS id, t.transaction_no AS transactionNo,
              t.transaction_type AS type, t.quantity AS qty, t.unit,
              t.from_location AS fromLocation, t.to_location AS toLocation,
              t.reason, t.created_at AS createdAt,
              u.user_name AS createdBy
       FROM inventory_transaction t
       LEFT JOIN \`user\` u ON t.created_by = u.user_id
       WHERE t.lot_id = ? ORDER BY t.created_at ASC`, [lotId]
    );

    // 공정 단계 배열 구성 (데이터 있는 단계만 포함)
    const trace = [
      { step: 1, stage: 'INCOMING', label: '입고검수', data: inspection || null },
      { step: 2, stage: 'SALTING', label: '염장', data: salting || null },
      { step: 3, stage: 'WASHING', label: '세척', data: washing || null },
      { step: 4, stage: 'METAL_DETECTION', label: '금속검출', data: metalDetect || null },
      { step: 5, stage: 'PACKAGING', label: '포장', data: packaging || null },
    ];

    const MES_BASE_URL = process.env.MES_BASE_URL || 'https://mes.chunbo.co.kr';

    return success(res, {
      lot: {
        id: lot.lot_id, lotNo: lot.lot_no, status: lot.status,
        rawMaterialName: lot.material_name, rawMaterialCode: lot.material_code,
        supplierName: lot.supplier_name,
        initialQty: lot.initial_qty, currentQty: lot.current_qty, unit: lot.unit,
        receivedDate: lot.incoming_date, expiryDate: lot.expiry_date,
        grade: lot.grade, origin: lot.origin,
        storageLocation: lot.storageLocation,
        qrCode: `${MES_BASE_URL}/lots/${lot.lot_no}`,
      },
      trace,
      workOrders,
      stockMovements,
    });
  } catch (err) { next(err); }
}

module.exports = {
  listPlans, createPlan, startPlan,
  createInspection, getPhotoUploadUrls, completeInspection,
  listLots, getLot, traceLot,
};
