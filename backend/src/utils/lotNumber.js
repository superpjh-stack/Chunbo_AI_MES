const { pool } = require('../config/database');

const CATEGORY_CODES = {
  GUL: 'GUL',
  ANG: 'ANG',
  GG: 'GG',
  MIX: 'MIX',
  JOG: 'JOG',
  EEL: 'EEL',
};

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

async function generateLotNo(categoryCode) {
  const dateStr = todayStr();
  const prefix = `CB-${dateStr}-${categoryCode}-`;

  const [rows] = await pool.query(
    `SELECT lot_no FROM lot_master
     WHERE lot_no LIKE ?
     ORDER BY lot_no DESC LIMIT 1`,
    [`${prefix}%`]
  );

  let seq = 1;
  if (rows.length > 0) {
    const last = rows[0].lot_no;
    const parts = last.split('-');
    seq = parseInt(parts[parts.length - 1]) + 1;
  }

  return `${prefix}${String(seq).padStart(3, '0')}`;
}

async function generatePlanNo() {
  const dateStr = todayStr();
  const prefix = `INC-${dateStr}-`;
  const [rows] = await pool.query(
    `SELECT plan_no FROM incoming_plan
     WHERE plan_no LIKE ?
     ORDER BY plan_no DESC LIMIT 1`,
    [`${prefix}%`]
  );
  let seq = 1;
  if (rows.length > 0) {
    const last = rows[0].plan_no;
    seq = parseInt(last.split('-').pop()) + 1;
  }
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

async function generateInspectionNo() {
  const dateStr = todayStr();
  const prefix = `INSP-${dateStr}-`;
  const [rows] = await pool.query(
    `SELECT inspection_no FROM incoming_inspection
     WHERE inspection_no LIKE ?
     ORDER BY inspection_no DESC LIMIT 1`,
    [`${prefix}%`]
  );
  let seq = 1;
  if (rows.length > 0) {
    const last = rows[0].inspection_no;
    seq = parseInt(last.split('-').pop()) + 1;
  }
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

async function generateShipmentNo() {
  const dateStr = todayStr();
  const prefix = `SHP-${dateStr}-`;
  const [rows] = await pool.query(
    `SELECT shipment_no FROM shipment_plan
     WHERE shipment_no LIKE ?
     ORDER BY shipment_no DESC LIMIT 1`,
    [`${prefix}%`]
  );
  let seq = 1;
  if (rows.length > 0) {
    const last = rows[0].shipment_no;
    seq = parseInt(last.split('-').pop()) + 1;
  }
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

module.exports = { generateLotNo, generatePlanNo, generateInspectionNo, generateShipmentNo, CATEGORY_CODES };
