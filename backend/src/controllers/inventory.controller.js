const { pool } = require('../config/database');
const { success, paginated, error } = require('../utils/response');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

async function getRawMaterialStock(req, res, next) {
  try {
    const { location, rawMaterialId, belowSafetyStock } = req.query;

    let materialWhere = 'WHERE rm.is_deleted = 0 AND rm.is_active = 1';
    const params = [];
    if (rawMaterialId) { materialWhere += ' AND rm.material_id = ?'; params.push(rawMaterialId); }

    const [materials] = await pool.query(
      `SELECT rm.material_id AS rawMaterialId, rm.material_name AS rawMaterialName,
              rm.unit, COALESCE(safety.safety_stock, 200) AS safetyStock
       FROM raw_material_master rm
       LEFT JOIN inventory_safety_stock safety ON rm.material_id = safety.item_id AND safety.item_type = 'MATERIAL'
       ${materialWhere}`,
      params
    );

    const result = [];
    for (const mat of materials) {
      let lotWhere = `WHERE inv.item_id = ? AND inv.item_type = 'MATERIAL' AND inv.is_deleted = 0
                      AND inv.quantity > 0`;
      const lotParams = [mat.rawMaterialId];
      if (location) { lotWhere += ' AND inv.location LIKE ?'; lotParams.push(`%${location}%`); }

      const [lots] = await pool.query(
        `SELECT l.lot_no AS lotNo, inv.quantity AS qty, inv.location,
                l.expiry_date AS expiryDate,
                (l.expiry_date::date - CURRENT_DATE) AS daysToExpiry,
                inv.status
         FROM inventory inv
         JOIN lot_master l ON inv.lot_id = l.lot_id
         ${lotWhere} ORDER BY l.expiry_date ASC`,
        lotParams
      );

      const totalQty = lots.reduce((s, l) => s + parseFloat(l.qty), 0);
      const isBelowSafety = totalQty < mat.safetyStock;

      if (belowSafetyStock === 'true' && !isBelowSafety) continue;

      result.push({
        rawMaterialId: mat.rawMaterialId,
        rawMaterialName: mat.rawMaterialName,
        totalQty, unit: mat.unit,
        safetyStock: mat.safetyStock,
        isBelowSafety,
        lots,
      });
    }

    return success(res, result);
  } catch (err) { next(err); }
}

async function getFinishedGoodsStock(req, res, next) {
  try {
    const { productId, location, belowSafetyStock } = req.query;

    let productWhere = 'WHERE p.is_deleted = 0 AND p.is_active = 1';
    const params = [];
    if (productId) { productWhere += ' AND p.product_id = ?'; params.push(productId); }

    const [products] = await pool.query(
      `SELECT p.product_id AS productId, p.product_name AS productName, p.unit,
              COALESCE(safety.safety_stock, 500) AS safetyStock
       FROM product_master p
       LEFT JOIN inventory_safety_stock safety ON p.product_id = safety.item_id AND safety.item_type = 'PRODUCT'
       ${productWhere}`,
      params
    );

    const result = [];
    for (const prod of products) {
      let lotWhere = `WHERE inv.item_id = ? AND inv.item_type = 'PRODUCT' AND inv.is_deleted = 0 AND inv.quantity > 0`;
      const lotParams = [prod.productId];
      if (location) { lotWhere += ' AND inv.location LIKE ?'; lotParams.push(`%${location}%`); }

      const [lots] = await pool.query(
        `SELECT l.lot_no AS lotNo,
                pkg.packaging_no AS packagingNo,
                inv.quantity AS qty, inv.location,
                l.manufacture_dt AS mfgDate,
                l.expiry_date AS expDate,
                (l.expiry_date::date - CURRENT_DATE) AS daysToExpiry,
                inv.status
         FROM inventory inv
         JOIN lot_master l ON inv.lot_id = l.lot_id
         LEFT JOIN packaging_result pkg ON l.lot_id = pkg.lot_id
         ${lotWhere} ORDER BY l.expiry_date ASC`,
        lotParams
      );

      const totalQty = lots.reduce((s, l) => s + parseFloat(l.qty), 0);
      const isBelowSafety = totalQty < prod.safetyStock;

      if (belowSafetyStock === 'true' && !isBelowSafety) continue;

      result.push({
        productId: prod.productId, productName: prod.productName,
        totalQty, unit: prod.unit,
        safetyStock: prod.safetyStock, isBelowSafety,
        lots,
      });
    }

    return success(res, result);
  } catch (err) { next(err); }
}

async function createTransaction(req, res, next) {
  try {
    const { type, itemType, lotNo, productId, qty, unit, fromLocation, toLocation, reason } = req.body;

    const [[lot]] = await pool.query(
      `SELECT lot_id, current_qty FROM lot_master WHERE lot_no = ? AND is_deleted = 0`, [lotNo]
    );
    if (!lot) return error(res, 'INV_001', `LOT ${lotNo}을(를) 찾을 수 없습니다.`, null, 404);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const txnNo = `TXN-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Date.now().toString().slice(-6)}`;

      await conn.query(
        `INSERT INTO inventory_transaction
         (transaction_no, transaction_type, lot_id, item_type, item_id, quantity, unit,
          from_location, to_location, reason, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [txnNo, type, lot.lot_id, itemType || 'MATERIAL', productId || null,
         qty, unit || 'kg', fromLocation || null, toLocation || null, reason || null, req.user.sub]
      );

      if (type === 'TRANSFER') {
        await conn.query(
          `UPDATE inventory SET location = ? WHERE lot_id = ? AND location = ? AND is_deleted = 0`,
          [toLocation, lot.lot_id, fromLocation]
        );
      } else if (type === 'ADJUST_OUT' || type === 'WRITE_OFF') {
        await conn.query(
          `UPDATE lot_master SET current_qty = GREATEST(0, current_qty - ?) WHERE lot_id = ?`,
          [qty, lot.lot_id]
        );
        await conn.query(
          `UPDATE inventory SET quantity = GREATEST(0, quantity - ?) WHERE lot_id = ? AND is_deleted = 0`,
          [qty, lot.lot_id]
        );
      } else if (type === 'ADJUST_IN') {
        await conn.query(
          `UPDATE lot_master SET current_qty = current_qty + ? WHERE lot_id = ?`, [qty, lot.lot_id]
        );
        await conn.query(
          `UPDATE inventory SET quantity = quantity + ? WHERE lot_id = ? AND is_deleted = 0`, [qty, lot.lot_id]
        );
      }

      await conn.commit();
      return success(res, {
        transactionId: txnNo, type, qty, completedAt: new Date().toISOString(),
      }, null, 201);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) { next(err); }
}

async function listTransactions(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { lotNo, type, dateFrom, dateTo } = req.query;

    let where = 'WHERE t.is_deleted = 0';
    const params = [];
    if (lotNo) { where += ' AND l.lot_no = ?'; params.push(lotNo); }
    if (type)  { where += ' AND t.transaction_type = ?'; params.push(type); }
    if (dateFrom) { where += ' AND t.created_at::date >= ?'; params.push(dateFrom); }
    if (dateTo)   { where += ' AND t.created_at::date <= ?'; params.push(dateTo); }

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM inventory_transaction t LEFT JOIN lot_master l ON t.lot_id = l.lot_id ${where}`, params
    );
    const [rows] = await pool.query(
      `SELECT t.transaction_id AS id, t.transaction_no AS transactionNo,
              t.transaction_type AS type, l.lot_no AS lotNo,
              t.quantity AS qty, t.unit, t.from_location AS fromLocation,
              t.to_location AS toLocation, t.reason, t.created_at AS createdAt,
              u.user_name AS createdBy
       FROM inventory_transaction t
       LEFT JOIN lot_master l ON t.lot_id = l.lot_id
       LEFT JOIN \`user\` u ON t.created_by = u.user_id
       ${where} ORDER BY t.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return paginated(res, rows, buildPaginationMeta(page, limit, total));
  } catch (err) { next(err); }
}

async function getSummary(req, res, next) {
  try {
    const [[rawStats]] = await pool.query(
      `SELECT COUNT(DISTINCT item_id) AS totalItems,
              COALESCE(SUM(quantity), 0) AS totalWeight
       FROM inventory WHERE item_type = 'MATERIAL' AND is_deleted = 0 AND quantity > 0`
    );

    const [[finStats]] = await pool.query(
      `SELECT COUNT(DISTINCT item_id) AS totalItems,
              COALESCE(SUM(quantity), 0) AS totalPacks
       FROM inventory WHERE item_type = 'PRODUCT' AND is_deleted = 0 AND quantity > 0`
    );

    const [alerts] = await pool.query(
      `SELECT rm.material_name AS itemName, SUM(inv.quantity) AS currentQty,
              COALESCE(safety.safety_stock, 200) AS safetyStock
       FROM inventory inv
       JOIN raw_material_master rm ON inv.item_id = rm.material_id
       LEFT JOIN inventory_safety_stock safety ON inv.item_id = safety.item_id AND safety.item_type = 'MATERIAL'
       WHERE inv.item_type = 'MATERIAL' AND inv.is_deleted = 0
       GROUP BY rm.material_id, rm.material_name, safety.safety_stock
       HAVING SUM(inv.quantity) < COALESCE(safety.safety_stock, 200)`
    );

    const [[nearExpiry]] = await pool.query(
      `SELECT COUNT(*) AS cnt FROM lot_master
       WHERE expiry_date IS NOT NULL AND (expiry_date::date - CURRENT_DATE) BETWEEN 0 AND 30
         AND status NOT IN ('SHIPPED', 'REJECTED') AND is_deleted = 0`
    );

    return success(res, {
      rawMaterials: {
        totalItems: rawStats.totalItems,
        totalWeight: parseFloat(rawStats.totalWeight),
        unit: 'kg',
        belowSafetyCount: alerts.length,
        nearExpiryCount: nearExpiry.cnt,
      },
      finishedGoods: {
        totalItems: finStats.totalItems,
        totalPacks: parseFloat(finStats.totalPacks),
        belowSafetyCount: 0,
        nearExpiryCount: 0,
      },
      alerts: alerts.map((a) => ({
        type: 'BELOW_SAFETY', itemName: a.itemName,
        currentQty: parseFloat(a.currentQty), safetyStock: a.safetyStock,
      })),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) { next(err); }
}

module.exports = { getRawMaterialStock, getFinishedGoodsStock, createTransaction, listTransactions, getSummary };
