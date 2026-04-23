const { pool } = require('../config/database');
const { success, created, paginated, notFound, error } = require('../utils/response');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { generateShipmentNo } = require('../utils/lotNumber');

async function listPlans(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { dateFrom, dateTo, status, customerId } = req.query;

    let where = 'WHERE sp.is_deleted = 0';
    const params = [];
    if (dateFrom) { where += ' AND sp.planned_date >= ?'; params.push(dateFrom); }
    if (dateTo)   { where += ' AND sp.planned_date <= ?'; params.push(dateTo); }
    if (status)   { where += ' AND sp.status = ?'; params.push(status); }
    if (customerId) { where += ' AND sp.customer_id = ?'; params.push(customerId); }

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM shipment_plan sp ${where}`, params
    );
    const [rows] = await pool.query(
      `SELECT sp.plan_id AS id, sp.shipment_no AS shipmentNo,
              c.customer_name AS customerName,
              sp.planned_date AS plannedDate, sp.deadline,
              COUNT(si.item_id) AS totalItems,
              COALESCE(SUM(si.planned_qty), 0) AS totalQty,
              sp.status, sp.urgency,
              json_agg(json_build_object('lotNo', si.lot_no, 'qty', si.planned_qty))
                FILTER (WHERE si.item_id IS NOT NULL) AS items
       FROM shipment_plan sp
       LEFT JOIN customer_master c ON sp.customer_id = c.customer_id
       LEFT JOIN shipment_item si ON sp.plan_id = si.plan_id AND si.is_deleted = 0
       ${where} GROUP BY sp.plan_id, sp.shipment_no, sp.planned_date, sp.deadline, sp.status, sp.urgency, c.customer_name
       ORDER BY sp.planned_date ASC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return paginated(res, rows, buildPaginationMeta(page, limit, total));
  } catch (err) { next(err); }
}

async function createPlan(req, res, next) {
  try {
    const { customerId, plannedDate, deadline, vehicleNo, driverName, items } = req.body;

    const [[cust]] = await pool.query(
      `SELECT customer_id FROM customer_master WHERE customer_id = ? AND is_deleted = 0`, [customerId]
    );
    if (!cust) return notFound(res, '거래처를 찾을 수 없습니다.');

    const shipmentNo = await generateShipmentNo();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [planResult] = await conn.query(
        `INSERT INTO shipment_plan
         (shipment_no, customer_id, planned_date, deadline, vehicle_no, driver_name, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, 'PLANNED', ?) RETURNING plan_id AS id`,
        [shipmentNo, customerId, plannedDate, deadline || null, vehicleNo || null, driverName || null, req.user.sub]
      );
      const planId = planResult.insertId;

      for (const item of items) {
        await conn.query(
          `INSERT INTO shipment_item (plan_id, product_id, lot_no, planned_qty, unit)
           VALUES (?, ?, ?, ?, ?)`,
          [planId, item.productId, item.lotNo || null, item.qty, item.unit || '팩']
        );
      }

      await conn.commit();
      return created(res, { id: planId, shipmentNo, status: 'PLANNED', createdAt: new Date().toISOString() }, '출하 계획이 등록되었습니다.');
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) { next(err); }
}

async function executePlan(req, res, next) {
  try {
    const { id } = req.params;
    const { actualShipDate, vehicleNo, driverName, driverPhone, items, deliveryNote } = req.body;

    const [[plan]] = await pool.query(
      `SELECT plan_id, shipment_no, status FROM shipment_plan WHERE plan_id = ? AND is_deleted = 0`, [id]
    );
    if (!plan) return notFound(res, '출하 계획을 찾을 수 없습니다.');
    if (plan.status === 'SHIPPED') {
      return error(res, 'SHP_002', '이미 출하 처리된 계획입니다.', null, 409);
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const waybillNo = `WB-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Date.now().toString().slice(-6)}`;
      const shipDate = new Date(actualShipDate);

      await conn.query(
        `UPDATE shipment_plan SET
         status = 'SHIPPED', actual_ship_date = ?, vehicle_no = COALESCE(?, vehicle_no),
         driver_name = COALESCE(?, driver_name), driver_phone = ?, waybill_no = ?,
         delivery_note = ?, shipped_by = ?
         WHERE plan_id = ?`,
        [shipDate, vehicleNo || null, driverName || null, driverPhone || null,
         waybillNo, deliveryNote || null, req.user.sub, id]
      );

      // 재고 차감
      for (const item of items) {
        if (!item.lotNo) continue;
        const [[lot]] = await conn.query(
          `SELECT lot_id, current_qty FROM lot_master WHERE lot_no = ? AND is_deleted = 0`, [item.lotNo]
        );
        if (!lot) continue;

        await conn.query(
          `UPDATE lot_master SET current_qty = GREATEST(0, current_qty - ?),
           status = CASE WHEN current_qty - ? <= 0 THEN 'SHIPPED' ELSE status END
           WHERE lot_id = ?`,
          [item.qty, item.qty, lot.lot_id]
        );

        await conn.query(
          `UPDATE inventory SET quantity = GREATEST(0, quantity - ?)
           WHERE lot_id = ? AND is_deleted = 0`,
          [item.qty, lot.lot_id]
        );

        await conn.query(
          `INSERT INTO inventory_transaction
           (transaction_no, transaction_type, lot_id, item_type, quantity, unit,
            from_location, reason, created_by)
           VALUES (?, 'SHIP_OUT', ?, 'PRODUCT', ?, ?, '출하대기구역', '출하 처리', ?)`,
          [`TXN-${Date.now()}`, lot.lot_id, item.qty, item.unit || '팩', req.user.sub]
        );
      }

      await conn.commit();
      return success(res, {
        shipmentId: id, shipmentNo: plan.shipment_no,
        status: 'SHIPPED', shippedAt: shipDate.toISOString(), waybillNo,
      }, '출하가 완료되었습니다. 재고가 차감되었습니다.');
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) { next(err); }
}

async function deadlineDashboard(req, res, next) {
  try {
    const today = new Date().toISOString().slice(0, 10);

    const [[todayStats]] = await pool.query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'SHIPPED' THEN 1 ELSE 0 END) AS completed,
         SUM(CASE WHEN status != 'SHIPPED' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN status != 'SHIPPED' AND deadline < NOW() THEN 1 ELSE 0 END) AS overdue
       FROM shipment_plan
       WHERE planned_date = ? AND is_deleted = 0`, [today]
    );

    const [[upcoming]] = await pool.query(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status != 'SHIPPED' AND EXTRACT(EPOCH FROM (deadline - NOW()))/3600 < 4 THEN 1 ELSE 0 END) AS atRisk
       FROM shipment_plan
       WHERE planned_date BETWEEN ? AND (CAST(? AS DATE) + INTERVAL '7 days') AND is_deleted = 0`,
      [today, today]
    );

    const [critical] = await pool.query(
      `SELECT sp.plan_id, sp.shipment_no AS shipmentNo,
              c.customer_name AS customerName,
              sp.deadline,
              EXTRACT(EPOCH FROM (sp.deadline - NOW()))/3600 AS remainingHours,
              sp.status,
              CASE
                WHEN EXTRACT(EPOCH FROM (sp.deadline - NOW()))/3600 < 2 THEN 'CRITICAL'
                WHEN EXTRACT(EPOCH FROM (sp.deadline - NOW()))/3600 < 4 THEN 'HIGH'
                ELSE 'NORMAL'
              END AS risk
       FROM shipment_plan sp
       LEFT JOIN customer_master c ON sp.customer_id = c.customer_id
       WHERE sp.status != 'SHIPPED' AND sp.deadline IS NOT NULL
         AND sp.planned_date = ? AND sp.is_deleted = 0
       ORDER BY sp.deadline ASC LIMIT 10`, [today]
    );

    return success(res, {
      today: {
        total: todayStats.total || 0,
        completed: todayStats.completed || 0,
        pending: todayStats.pending || 0,
        overdue: todayStats.overdue || 0,
      },
      upcoming7Days: {
        total: upcoming.total || 0,
        atRisk: upcoming.atRisk || 0,
      },
      criticalShipments: critical,
    });
  } catch (err) { next(err); }
}

async function listHistory(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { dateFrom, dateTo, customerId } = req.query;

    let where = 'WHERE sp.status = \'SHIPPED\' AND sp.is_deleted = 0';
    const params = [];
    if (dateFrom) { where += ' AND sp.actual_ship_date >= ?'; params.push(dateFrom); }
    if (dateTo)   { where += ' AND sp.actual_ship_date <= ?'; params.push(dateTo + ' 23:59:59'); }
    if (customerId) { where += ' AND sp.customer_id = ?'; params.push(customerId); }

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM shipment_plan sp ${where}`, params
    );
    const [rows] = await pool.query(
      `SELECT sp.plan_id AS id, sp.shipment_no AS shipmentNo,
              c.customer_name AS customerName, c.channel,
              sp.planned_date AS plannedDate, sp.actual_ship_date AS actualShipDate,
              sp.waybill_no AS waybillNo, sp.vehicle_no AS vehicleNo,
              sp.driver_name AS driverName, sp.status
       FROM shipment_plan sp
       LEFT JOIN customer_master c ON sp.customer_id = c.customer_id
       ${where} ORDER BY sp.actual_ship_date DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return paginated(res, rows, buildPaginationMeta(page, limit, total));
  } catch (err) { next(err); }
}

module.exports = { listPlans, createPlan, executePlan, deadlineDashboard, listHistory };
