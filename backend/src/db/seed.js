require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME     || 'chunbo_mes',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

async function upsertReturning(client, sql, params, conflictCol) {
  // INSERT ... ON CONFLICT DO UPDATE (no-op) RETURNING id
  const { rows } = await client.query(sql, params);
  return rows[0];
}

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── 1. 원자재 마스터 ──────────────────────────────────────────────────────
    const materialDefs = [
      ['RM-GUL-001', '굴비(참조기)', '어류',  '전남 영광',  'kg', 'COLD', -2,  2,  90],
      ['RM-ANG-001', '장어(붕장어)', '어류',  '전남 완도',  'kg', 'COLD', -2,  2,  60],
      ['RM-GG-001',  '꽃게',         '갑각류','충남 태안',  'kg', 'COLD',  0,  4,  30],
      ['RM-JOG-001', '조기',         '어류',  '전북 군산',  'kg', 'COLD', -2,  2,  90],
      ['RM-NOK-001', '낙지',         '연체류','전남 무안',  'kg', 'COLD',  0,  4,  14],
      ['RM-JEO-001', '전어',         '어류',  '경남 거제',  'kg', 'COLD', -2,  2,  60],
      ['RM-SAM-001', '삼치',         '어류',  '제주도',     'kg', 'COLD', -2,  2,  60],
      ['RM-DOM-001', '도미(참돔)',   '어류',  '경남 통영',  'kg', 'COLD', -2,  2,  90],
      ['RM-MEL-001', '멸치(대멸)',  '어류',  '경남 남해',  'kg', 'COLD',  0,  4,  30],
      ['RM-TAE-001', '명태(동태)',  '어류',  '강원 속초',  'kg', 'FREEZE',-18,-15,365],
    ];
    const matMap = {};
    for (const [code, name, cat, origin, unit, method, tMin, tMax, shelf] of materialDefs) {
      const { rows } = await client.query(`
        INSERT INTO raw_material_master
          (material_code, material_name, category, origin, unit,
           storage_method, storage_temp_min, storage_temp_max, shelf_life_days)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        ON CONFLICT (material_code) DO UPDATE SET material_name=EXCLUDED.material_name
        RETURNING material_id`,
        [code, name, cat, origin, unit, method, tMin, tMax, shelf]
      );
      matMap[code] = rows[0].material_id;
    }
    console.log('✅ 원자재 마스터 10건');

    // ── 2. 공급처 마스터 ──────────────────────────────────────────────────────
    const supplierDefs = [
      ['SUP-001', '영광수산(주)',       '401-81-12345', 'A', 1],
      ['SUP-002', '완도장어영농조합',   '406-82-23456', 'A', 1],
      ['SUP-003', '태안꽃게조합',       '305-82-34567', 'B', 0],
      ['SUP-004', '군산수산(주)',        '403-81-45678', 'A', 1],
      ['SUP-005', '무안낙지영농조합',   '407-82-56789', 'B', 1],
      ['SUP-006', '거제전어조합',       '325-82-67890', 'B', 0],
      ['SUP-007', '제주삼치수산',       '616-81-78901', 'A', 1],
      ['SUP-008', '통영참돔영농조합',   '322-82-89012', 'A', 1],
      ['SUP-009', '남해멸치조합',       '312-82-90123', 'B', 0],
      ['SUP-010', '속초동태수산(주)',   '211-81-01234', 'A', 1],
    ];
    const supMap = {};
    for (const [code, name, bno, rating, haccp] of supplierDefs) {
      const { rows } = await client.query(`
        INSERT INTO supplier_master (supplier_code, supplier_name, business_no, rating, haccp_cert_yn)
        VALUES ($1,$2,$3,$4,$5)
        ON CONFLICT (supplier_code) DO UPDATE SET supplier_name=EXCLUDED.supplier_name
        RETURNING supplier_id`,
        [code, name, bno, rating, haccp]
      );
      supMap[code] = rows[0].supplier_id;
    }
    console.log('✅ 공급처 마스터 10건');

    // ── 3. 거래처 마스터 ──────────────────────────────────────────────────────
    const customerDefs = [
      ['CUST-001', '롯데마트(주)',       'RETAIL',   50000000],
      ['CUST-002', '이마트(주)',         'RETAIL',   80000000],
      ['CUST-003', '홈플러스(주)',       'RETAIL',   60000000],
      ['CUST-004', '쿠팡(주)',           'ONLINE',  100000000],
      ['CUST-005', '마켓컬리',           'ONLINE',   30000000],
      ['CUST-006', '수협중앙회',         'WHOLESALE',200000000],
      ['CUST-007', '한국수산자원공사',   'B2G',     150000000],
      ['CUST-008', '서울강남수산시장',   'MARKET',   20000000],
      ['CUST-009', '천보수산 직판장',    'DIRECT',   10000000],
      ['CUST-010', '부산자갈치수산(주)', 'WHOLESALE', 40000000],
    ];
    const custMap = {};
    for (const [code, name, channel, credit] of customerDefs) {
      const { rows } = await client.query(`
        INSERT INTO customer_master (customer_code, customer_name, channel, credit_limit)
        VALUES ($1,$2,$3,$4)
        ON CONFLICT (customer_code) DO UPDATE SET customer_name=EXCLUDED.customer_name
        RETURNING customer_id`,
        [code, name, channel, credit]
      );
      custMap[code] = rows[0].customer_id;
    }
    console.log('✅ 거래처 마스터 10건');

    // ── 4. 제품 마스터 ────────────────────────────────────────────────────────
    const productDefs = [
      ['PRD-GUL-A', '굴비 A등급 손질',     '건조수산', 'kg', 180, -5,  0, 500],
      ['PRD-GUL-B', '굴비 B등급 손질',     '건조수산', 'kg', 180, -5,  0, 500],
      ['PRD-ANG-S', '염장장어 진공팩',      '염장수산', 'kg',  90, -5,  0, 300],
      ['PRD-GG-L',  '꽃게장 대(大)',        '가공수산', 'kg',  30,  0,  4, 800],
      ['PRD-JOG-A', '참조기 염건 A',        '건조수산', 'kg', 180, -5,  0, 400],
      ['PRD-NOK-F', '낙지볶음 냉동팩',      '냉동수산', 'kg', 365,-18,-15, 250],
      ['PRD-JEO-S', '전어 소금구이용 손질', '신선수산', 'kg',   7,  0,  4, 600],
      ['PRD-SAM-S', '삼치 토막 냉동',       '냉동수산', 'kg', 365,-18,-15, 500],
      ['PRD-DOM-A', '참돔 활어회 손질',     '신선수산', 'kg',   3,  0,  4, 700],
      ['PRD-MEL-D', '멸치 대멸 건조',       '건조수산', 'kg', 365,  0, 20, 100],
    ];
    for (const [code, name, cat, unit, shelf, tMin, tMax, netW] of productDefs) {
      await client.query(`
        INSERT INTO product_master
          (product_code, product_name, category, unit, shelf_life_days,
           storage_temp_min, storage_temp_max, net_weight_g)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        ON CONFLICT (product_code) DO UPDATE SET product_name=EXCLUDED.product_name`,
        [code, name, cat, unit, shelf, tMin, tMax, netW]
      );
    }
    console.log('✅ 제품 마스터 10건');

    // ── 5. 입고 계획 ──────────────────────────────────────────────────────────
    const planDefs = [
      ['INC-20260410-001', 'RM-GUL-001', 'SUP-001', '2026-04-10', 500,  'COMPLETED'],
      ['INC-20260411-001', 'RM-ANG-001', 'SUP-002', '2026-04-11', 200,  'COMPLETED'],
      ['INC-20260412-001', 'RM-GG-001',  'SUP-003', '2026-04-12', 300,  'COMPLETED'],
      ['INC-20260413-001', 'RM-JOG-001', 'SUP-004', '2026-04-13', 400,  'COMPLETED'],
      ['INC-20260414-001', 'RM-NOK-001', 'SUP-005', '2026-04-14', 150,  'COMPLETED'],
      ['INC-20260415-001', 'RM-JEO-001', 'SUP-006', '2026-04-15', 250,  'COMPLETED'],
      ['INC-20260416-001', 'RM-SAM-001', 'SUP-007', '2026-04-16', 350,  'COMPLETED'],
      ['INC-20260417-001', 'RM-DOM-001', 'SUP-008', '2026-04-17', 100,  'IN_PROGRESS'],
      ['INC-20260420-001', 'RM-MEL-001', 'SUP-009', '2026-04-20', 600,  'PLANNED'],
      ['INC-20260423-001', 'RM-TAE-001', 'SUP-010', '2026-04-23', 800,  'PLANNED'],
    ];
    for (const [planNo, matCode, supCode, date, qty, status] of planDefs) {
      await client.query(`
        INSERT INTO incoming_plan
          (plan_no, raw_material_id, supplier_id, planned_date, planned_qty, unit, status)
        VALUES ($1,$2,$3,$4,$5,'kg',$6)
        ON CONFLICT (plan_no) DO NOTHING`,
        [planNo, matMap[matCode], supMap[supCode], date, qty, status]
      );
    }
    console.log('✅ 입고 계획 10건');

    // ── 6. LOT 마스터 ─────────────────────────────────────────────────────────
    const lotDefs = [
      ['CB-20260410-GUL-001','RM-GUL-001','SUP-001','전남 영광','2026-04-10',500, 480, 'IN_STORAGE','A','2026-07-10'],
      ['CB-20260411-ANG-001','RM-ANG-001','SUP-002','전남 완도','2026-04-11',200, 195, 'IN_STORAGE','A','2026-06-10'],
      ['CB-20260412-GG-001', 'RM-GG-001', 'SUP-003','충남 태안','2026-04-12',300, 290, 'IN_STORAGE','B','2026-05-12'],
      ['CB-20260413-JOG-001','RM-JOG-001','SUP-004','전북 군산','2026-04-13',400, 380, 'IN_STORAGE','A','2026-07-13'],
      ['CB-20260414-NOK-001','RM-NOK-001','SUP-005','전남 무안','2026-04-14',150, 145, 'IN_STORAGE','A','2026-04-28'],
      ['CB-20260415-JEO-001','RM-JEO-001','SUP-006','경남 거제','2026-04-15',250, 240, 'SALTING',  'B','2026-06-14'],
      ['CB-20260416-SAM-001','RM-SAM-001','SUP-007','제주도',   '2026-04-16',350, 350, 'IN_STORAGE','A','2026-06-15'],
      ['CB-20260417-DOM-001','RM-DOM-001','SUP-008','경남 통영','2026-04-17',100, 100, 'RECEIVED', 'A','2026-04-20'],
      ['CB-20260420-MEL-001','RM-MEL-001','SUP-009','경남 남해','2026-04-20',600, 600, 'IN_STORAGE','A','2026-05-20'],
      ['CB-20260423-GUL-001','RM-GUL-001','SUP-001','전남 영광','2026-04-23',300, 300, 'RECEIVED', null,'2026-07-23'],
    ];
    const lots = [];
    for (const [lotNo, matCode, supCode, origin, date, initQty, curQty, status, grade, expiry] of lotDefs) {
      const { rows } = await client.query(`
        INSERT INTO lot_master
          (lot_no, lot_type, material_id, supplier_id, origin,
           incoming_date, initial_qty, current_qty, unit, status, grade, expiry_date)
        VALUES ($1,'RAW',$2,$3,$4,$5,$6,$7,'kg',$8,$9,$10)
        ON CONFLICT (lot_no) DO UPDATE SET current_qty=EXCLUDED.current_qty
        RETURNING lot_id`,
        [lotNo, matMap[matCode], supMap[supCode], origin, date, initQty, curQty, status, grade, expiry]
      );
      lots.push({ lotId: rows[0].lot_id, matId: matMap[matCode], curQty, lotNo });
    }
    console.log('✅ LOT 마스터 10건');

    // ── 7. 재고 ──────────────────────────────────────────────────────────────
    const locations = [
      '냉장창고 A-01','냉장창고 A-02','냉장창고 B-01','냉장창고 B-02','냉장창고 A-03',
      '염장실 D-01',  '냉동창고 C-01','입고대기장',   '냉장창고 B-03','냉동창고 C-02',
    ];
    for (let i = 0; i < lots.length; i++) {
      const { lotId, matId, curQty } = lots[i];
      await client.query(`
        INSERT INTO inventory
          (lot_id, inventory_type, item_type, item_id, quantity, unit, location, status)
        VALUES ($1,'RAW_MATERIAL','MATERIAL',$2,$3,'kg',$4,'STORED')
        ON CONFLICT DO NOTHING`,
        [lotId, matId, curQty, locations[i]]
      );
    }
    console.log('✅ 재고 10건');

    // ── 8. 안전재고 ───────────────────────────────────────────────────────────
    for (const [, matId] of Object.entries(matMap)) {
      await client.query(`
        INSERT INTO inventory_safety_stock (item_type, item_id, safety_stock, unit)
        VALUES ('MATERIAL',$1,100,'kg')
        ON CONFLICT (item_type, item_id) DO NOTHING`,
        [matId]
      );
    }
    console.log('✅ 안전재고 10건');

    // ── 9. 출하 계획 ──────────────────────────────────────────────────────────
    const shipDefs = [
      ['SHP-20260418-001','CUST-001','2026-04-18','2026-04-18 14:00','SHIPPED', 'NORMAL'],
      ['SHP-20260419-001','CUST-002','2026-04-19','2026-04-19 15:00','SHIPPED', 'NORMAL'],
      ['SHP-20260420-001','CUST-003','2026-04-20','2026-04-20 16:00','SHIPPED', 'NORMAL'],
      ['SHP-20260421-001','CUST-004','2026-04-21','2026-04-21 14:00','SHIPPED', 'HIGH'  ],
      ['SHP-20260422-001','CUST-005','2026-04-22','2026-04-22 13:00','SHIPPED', 'NORMAL'],
      ['SHP-20260423-001','CUST-001','2026-04-23','2026-04-23 18:00','PLANNED', 'NORMAL'],
      ['SHP-20260424-001','CUST-006','2026-04-24','2026-04-24 10:00','PLANNED', 'HIGH'  ],
      ['SHP-20260425-001','CUST-002','2026-04-25','2026-04-25 14:00','PLANNED', 'NORMAL'],
      ['SHP-20260426-001','CUST-007','2026-04-26','2026-04-26 09:00','PLANNED', 'NORMAL'],
      ['SHP-20260428-001','CUST-010','2026-04-28','2026-04-28 16:00','PLANNED', 'NORMAL'],
    ];
    const shipIds = [];
    for (const [shipNo, custCode, planDate, deadline, status, urgency] of shipDefs) {
      const shipped = status === 'SHIPPED';
      const { rows } = await client.query(`
        INSERT INTO shipment_plan
          (shipment_no, customer_id, planned_date, deadline, status, urgency,
           actual_ship_date, vehicle_no, driver_name)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        ON CONFLICT (shipment_no) DO NOTHING
        RETURNING plan_id`,
        [
          shipNo, custMap[custCode], planDate, deadline, status, urgency,
          shipped ? deadline : null,
          shipped ? '12가3456' : null,
          shipped ? '홍길동' : null,
        ]
      );
      if (rows.length) shipIds.push(rows[0].plan_id);
    }
    console.log('✅ 출하 계획 10건');

    // ── 10. 출하 품목 ─────────────────────────────────────────────────────────
    const itemPairs = [
      [lots[0].lotNo,100],[lots[1].lotNo, 50],[lots[2].lotNo, 80],[lots[3].lotNo,120],
      [lots[4].lotNo, 40],[lots[0].lotNo,150],[lots[6].lotNo,200],[lots[5].lotNo, 70],
      [lots[8].lotNo,180],[lots[2].lotNo, 90],
    ];
    for (let i = 0; i < Math.min(shipIds.length, itemPairs.length); i++) {
      await client.query(`
        INSERT INTO shipment_item (plan_id, lot_no, planned_qty, unit)
        VALUES ($1,$2,$3,'kg') ON CONFLICT DO NOTHING`,
        [shipIds[i], itemPairs[i][0], itemPairs[i][1]]
      );
    }
    console.log('✅ 출하 품목 10건');

    // ── 11. 관리자 계정 ───────────────────────────────────────────────────────
    const hash = await bcrypt.hash('admin1234', 10);
    await client.query(`
      INSERT INTO "user"
        (username, user_name, email, password_hash, department, position, is_active)
      VALUES ('admin','관리자','admin@chunbo.com',$1,'경영','공장장',1::smallint)
      ON CONFLICT (username) DO NOTHING`,
      [hash]
    );
    console.log('✅ 관리자 계정 (admin / admin1234)');

    await client.query('COMMIT');
    console.log('\n🎉 시범 데이터 삽입 완료!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ 시드 실패:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch(() => process.exit(1));
