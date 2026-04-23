const { pool } = require('../config/database');
const { success, created, paginated, notFound } = require('../utils/response');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

// ── Products ─────────────────────────────────────────────────────────────────

async function listProducts(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { keyword, status, category } = req.query;

    let where = 'WHERE p.is_deleted = 0';
    const params = [];
    if (keyword) { where += ' AND p.product_name LIKE ?'; params.push(`%${keyword}%`); }
    if (category) { where += ' AND p.category = ?'; params.push(category); }
    if (status === 'ACTIVE') { where += ' AND p.is_active = 1'; }
    else if (status === 'INACTIVE') { where += ' AND p.is_active = 0'; }

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM product_master p ${where}`, params);
    const [rows] = await pool.query(
      `SELECT product_id AS id, product_code AS code, product_name AS name, category, unit,
              shelf_life_days AS shelfLifeDays, storage_temp_min AS storageTempMin,
              storage_temp_max AS storageTempMax, salt_ratio_min, salt_ratio_max,
              is_active AS isActive, created_at AS createdAt
       FROM product_master p ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return paginated(res, rows, buildPaginationMeta(page, limit, total));
  } catch (err) { next(err); }
}

async function createProduct(req, res, next) {
  try {
    const { code, name, category, unit, shelfLifeDays, storageTemp, saltingStandard, netWeightG, packCount, boxQty } = req.body;
    const [result] = await pool.query(
      `INSERT INTO product_master
       (product_code, product_name, category, unit, shelf_life_days,
        storage_temp_min, storage_temp_max, salt_ratio_min, salt_ratio_max,
        net_weight_g, pack_count, box_qty, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING product_id AS id`,
      [code, name, category, unit || 'kg', shelfLifeDays || null,
       storageTemp?.min || null, storageTemp?.max || null,
       saltingStandard?.saltConcentrationMin || null, saltingStandard?.saltConcentrationMax || null,
       netWeightG || null, packCount || 1, boxQty || 10,
       req.user.sub]
    );
    return created(res, { id: result.insertId, code, name }, '제품이 등록되었습니다.');
  } catch (err) { next(err); }
}

async function updateProduct(req, res, next) {
  try {
    const { id } = req.params;
    const fields = req.body;
    const map = {
      name: 'product_name', category: 'category', unit: 'unit',
      shelfLifeDays: 'shelf_life_days', netWeightG: 'net_weight_g',
      packCount: 'pack_count', boxQty: 'box_qty',
    };
    const setClauses = [];
    const params = [];
    for (const [k, col] of Object.entries(map)) {
      if (fields[k] !== undefined) { setClauses.push(`${col} = ?`); params.push(fields[k]); }
    }
    if (fields.storageTemp?.min !== undefined) { setClauses.push('storage_temp_min = ?'); params.push(fields.storageTemp.min); }
    if (fields.storageTemp?.max !== undefined) { setClauses.push('storage_temp_max = ?'); params.push(fields.storageTemp.max); }
    if (!setClauses.length) return success(res, { id }, '변경 사항이 없습니다.');
    setClauses.push('updated_by = ?'); params.push(req.user.sub);
    params.push(id);
    await pool.query(`UPDATE product_master SET ${setClauses.join(', ')} WHERE product_id = ? AND is_deleted = 0`, params);
    return success(res, { id, updatedAt: new Date().toISOString() }, '제품 정보가 수정되었습니다.');
  } catch (err) { next(err); }
}

async function deleteProduct(req, res, next) {
  try {
    await pool.query(`UPDATE product_master SET is_deleted = 1, is_active = 0 WHERE product_id = ?`, [req.params.id]);
    return success(res, null, '제품이 비활성화되었습니다.');
  } catch (err) { next(err); }
}

// ── Raw Materials ─────────────────────────────────────────────────────────────

async function listRawMaterials(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { keyword, origin, status } = req.query;
    let where = 'WHERE is_deleted = 0';
    const params = [];
    if (keyword) { where += ' AND material_name LIKE ?'; params.push(`%${keyword}%`); }
    if (origin) { where += ' AND origin LIKE ?'; params.push(`%${origin}%`); }
    if (status === 'ACTIVE') { where += ' AND is_active = 1'; }

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM raw_material_master ${where}`, params);
    const [rows] = await pool.query(
      `SELECT material_id AS id, material_code AS code, material_name AS name, category,
              origin, unit, storage_method AS storageType,
              storage_temp_min AS storageTempMin, storage_temp_max AS storageTempMax,
              is_active AS isActive
       FROM raw_material_master ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return paginated(res, rows, buildPaginationMeta(page, limit, total));
  } catch (err) { next(err); }
}

async function createRawMaterial(req, res, next) {
  try {
    const { code, name, category, origin, unit, storageType, storageTemp } = req.body;
    const [result] = await pool.query(
      `INSERT INTO raw_material_master (material_code, material_name, category, origin, unit, storage_method, storage_temp_min, storage_temp_max)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING material_id AS id`,
      [code, name, category, origin || null, unit || 'kg', storageType || 'FROZEN', storageTemp?.min || null, storageTemp?.max || null]
    );
    return created(res, { id: result.insertId, code, name }, '원료가 등록되었습니다.');
  } catch (err) { next(err); }
}

async function updateRawMaterial(req, res, next) {
  try {
    const { id } = req.params;
    const { name, origin, unit, storageType, storageTemp } = req.body;
    await pool.query(
      `UPDATE raw_material_master SET material_name = COALESCE(?, material_name),
       origin = COALESCE(?, origin), unit = COALESCE(?, unit),
       storage_method = COALESCE(?, storage_method),
       storage_temp_min = COALESCE(?, storage_temp_min), storage_temp_max = COALESCE(?, storage_temp_max)
       WHERE material_id = ? AND is_deleted = 0`,
      [name || null, origin || null, unit || null, storageType || null,
       storageTemp?.min ?? null, storageTemp?.max ?? null, id]
    );
    return success(res, { id }, '원료 정보가 수정되었습니다.');
  } catch (err) { next(err); }
}

async function deleteRawMaterial(req, res, next) {
  try {
    await pool.query(`UPDATE raw_material_master SET is_deleted = 1, is_active = 0 WHERE material_id = ?`, [req.params.id]);
    return success(res, null, '원료가 비활성화되었습니다.');
  } catch (err) { next(err); }
}

// ── Suppliers ─────────────────────────────────────────────────────────────────

async function listSuppliers(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { keyword, rating } = req.query;
    let where = 'WHERE is_deleted = 0';
    const params = [];
    if (keyword) { where += ' AND supplier_name LIKE ?'; params.push(`%${keyword}%`); }
    if (rating) { where += ' AND rating = ?'; params.push(rating); }

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM supplier_master ${where}`, params);
    const [rows] = await pool.query(
      `SELECT supplier_id AS id, supplier_code AS code, supplier_name AS name,
              business_no AS bizNo, contact_person AS contactName, phone AS contactPhone,
              address, rating, haccp_cert_yn AS haccpCert, is_active AS isActive
       FROM supplier_master ${where} ORDER BY supplier_name ASC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return paginated(res, rows, buildPaginationMeta(page, limit, total));
  } catch (err) { next(err); }
}

async function createSupplier(req, res, next) {
  try {
    const { code, name, bizNo, ceoName, contactName, contactPhone, email, address, rating, paymentTerms, haccpCertNo, memo } = req.body;
    const [result] = await pool.query(
      `INSERT INTO supplier_master (supplier_code, supplier_name, business_no, ceo_name, contact_person, phone, email, address, rating, payment_terms, haccp_cert_no)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING supplier_id AS id`,
      [code, name, bizNo || null, ceoName || null, contactName || null, contactPhone || null, email || null, address || null, rating || 'B', paymentTerms || null, haccpCertNo || null]
    );
    return created(res, { id: result.insertId, code, name }, '공급처가 등록되었습니다.');
  } catch (err) { next(err); }
}

async function updateSupplier(req, res, next) {
  try {
    const { id } = req.params;
    const { name, contactName, contactPhone, email, address, rating, paymentTerms } = req.body;
    await pool.query(
      `UPDATE supplier_master SET
       supplier_name = COALESCE(?, supplier_name), contact_person = COALESCE(?, contact_person),
       phone = COALESCE(?, phone), email = COALESCE(?, email), address = COALESCE(?, address),
       rating = COALESCE(?, rating), payment_terms = COALESCE(?, payment_terms)
       WHERE supplier_id = ? AND is_deleted = 0`,
      [name || null, contactName || null, contactPhone || null, email || null, address || null, rating || null, paymentTerms || null, id]
    );
    return success(res, { id }, '공급처 정보가 수정되었습니다.');
  } catch (err) { next(err); }
}

async function deleteSupplier(req, res, next) {
  try {
    await pool.query(`UPDATE supplier_master SET is_deleted = 1, is_active = 0 WHERE supplier_id = ?`, [req.params.id]);
    return success(res, null, '공급처가 비활성화되었습니다.');
  } catch (err) { next(err); }
}

// ── Customers ─────────────────────────────────────────────────────────────────

async function listCustomers(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { keyword, channel } = req.query;
    let where = 'WHERE is_deleted = 0';
    const params = [];
    if (keyword) { where += ' AND customer_name LIKE ?'; params.push(`%${keyword}%`); }
    if (channel) { where += ' AND channel = ?'; params.push(channel); }

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM customer_master ${where}`, params);
    const [rows] = await pool.query(
      `SELECT customer_id AS id, customer_code AS code, customer_name AS name,
              channel, contact_person AS contactName, phone AS contactPhone,
              address AS deliveryAddress, payment_terms AS paymentTerms, is_active AS isActive
       FROM customer_master ${where} ORDER BY customer_name ASC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return paginated(res, rows, buildPaginationMeta(page, limit, total));
  } catch (err) { next(err); }
}

async function createCustomer(req, res, next) {
  try {
    const { code, name, bizNo, channel, contactName, contactPhone, email, address, paymentTerms, creditLimit } = req.body;
    const [result] = await pool.query(
      `INSERT INTO customer_master (customer_code, customer_name, business_no, channel, contact_person, phone, email, address, payment_terms, credit_limit)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING customer_id AS id`,
      [code, name, bizNo || null, channel || 'DIRECT', contactName || null, contactPhone || null, email || null, address || null, paymentTerms || null, creditLimit || null]
    );
    return created(res, { id: result.insertId, code, name }, '거래처가 등록되었습니다.');
  } catch (err) { next(err); }
}

async function updateCustomer(req, res, next) {
  try {
    const { id } = req.params;
    const { name, contactName, contactPhone, email, address, paymentTerms, channel } = req.body;
    await pool.query(
      `UPDATE customer_master SET
       customer_name = COALESCE(?, customer_name), contact_person = COALESCE(?, contact_person),
       phone = COALESCE(?, phone), email = COALESCE(?, email), address = COALESCE(?, address),
       payment_terms = COALESCE(?, payment_terms), channel = COALESCE(?, channel)
       WHERE customer_id = ? AND is_deleted = 0`,
      [name || null, contactName || null, contactPhone || null, email || null, address || null, paymentTerms || null, channel || null, id]
    );
    return success(res, { id }, '거래처 정보가 수정되었습니다.');
  } catch (err) { next(err); }
}

async function deleteCustomer(req, res, next) {
  try {
    await pool.query(`UPDATE customer_master SET is_deleted = 1, is_active = 0 WHERE customer_id = ?`, [req.params.id]);
    return success(res, null, '거래처가 비활성화되었습니다.');
  } catch (err) { next(err); }
}

module.exports = {
  listProducts, createProduct, updateProduct, deleteProduct,
  listRawMaterials, createRawMaterial, updateRawMaterial, deleteRawMaterial,
  listSuppliers, createSupplier, updateSupplier, deleteSupplier,
  listCustomers, createCustomer, updateCustomer, deleteCustomer,
};
