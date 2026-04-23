require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { Pool } = require('pg');
const logger = require('../utils/logger');

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME     || 'chunbo_mes',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

// ─── PostgreSQL DDL ────────────────────────────────────────────────────────────
const TABLES = [

// ── 사용자/역할 ────────────────────────────────────────────────────────────────
`CREATE TABLE IF NOT EXISTS role (
    role_id   BIGSERIAL PRIMARY KEY,
    role_code VARCHAR(30) NOT NULL UNIQUE,
    role_name VARCHAR(50)
)`,

`CREATE TABLE IF NOT EXISTS "user" (
    user_id        BIGSERIAL PRIMARY KEY,
    username       VARCHAR(50) NOT NULL UNIQUE,
    user_name      VARCHAR(50) NOT NULL,
    email          VARCHAR(100) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    department     VARCHAR(50),
    position       VARCHAR(50),
    phone          VARCHAR(20),
    haccp_trained  SMALLINT NOT NULL DEFAULT 0,
    is_active      SMALLINT NOT NULL DEFAULT 1,
    is_locked      SMALLINT NOT NULL DEFAULT 0,
    login_fail_cnt INT NOT NULL DEFAULT 0,
    last_login_at  TIMESTAMP,
    is_deleted     SMALLINT NOT NULL DEFAULT 0,
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS user_role (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT NOT NULL,
    role_id    BIGINT NOT NULL,
    is_deleted SMALLINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

// ── 기준 정보 ──────────────────────────────────────────────────────────────────
`CREATE TABLE IF NOT EXISTS raw_material_master (
    material_id       BIGSERIAL PRIMARY KEY,
    material_code     VARCHAR(30) NOT NULL UNIQUE,
    material_name     VARCHAR(100) NOT NULL,
    category          VARCHAR(30),
    origin            VARCHAR(100),
    unit              VARCHAR(10) NOT NULL DEFAULT 'kg',
    storage_method    VARCHAR(30),
    storage_temp_min  NUMERIC(5,2),
    storage_temp_max  NUMERIC(5,2),
    shelf_life_days   INT,
    is_active         SMALLINT NOT NULL DEFAULT 1,
    is_deleted        SMALLINT NOT NULL DEFAULT 0,
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS supplier_master (
    supplier_id    BIGSERIAL PRIMARY KEY,
    supplier_code  VARCHAR(30) NOT NULL UNIQUE,
    supplier_name  VARCHAR(100) NOT NULL,
    business_no    VARCHAR(20),
    ceo_name       VARCHAR(50),
    contact_person VARCHAR(50),
    phone          VARCHAR(20),
    email          VARCHAR(100),
    address        TEXT,
    rating         CHAR(1) DEFAULT 'B',
    payment_terms  VARCHAR(50),
    haccp_cert_no  VARCHAR(50),
    haccp_cert_yn  SMALLINT NOT NULL DEFAULT 0,
    is_active      SMALLINT NOT NULL DEFAULT 1,
    is_deleted     SMALLINT NOT NULL DEFAULT 0,
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS product_master (
    product_id        BIGSERIAL PRIMARY KEY,
    product_code      VARCHAR(30) NOT NULL UNIQUE,
    product_name      VARCHAR(100) NOT NULL,
    category          VARCHAR(30),
    unit              VARCHAR(10) NOT NULL DEFAULT 'kg',
    shelf_life_days   INT,
    storage_temp_min  NUMERIC(5,2),
    storage_temp_max  NUMERIC(5,2),
    salt_ratio_min    NUMERIC(5,2),
    salt_ratio_max    NUMERIC(5,2),
    net_weight_g      INT,
    pack_count        INT DEFAULT 1,
    box_qty           INT DEFAULT 10,
    is_active         SMALLINT NOT NULL DEFAULT 1,
    is_deleted        SMALLINT NOT NULL DEFAULT 0,
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by        BIGINT,
    updated_by        BIGINT
)`,

`CREATE TABLE IF NOT EXISTS customer_master (
    customer_id    BIGSERIAL PRIMARY KEY,
    customer_code  VARCHAR(30) NOT NULL UNIQUE,
    customer_name  VARCHAR(100) NOT NULL,
    business_no    VARCHAR(20),
    channel        VARCHAR(30) DEFAULT 'DIRECT',
    contact_person VARCHAR(50),
    phone          VARCHAR(20),
    email          VARCHAR(100),
    address        TEXT,
    payment_terms  VARCHAR(50),
    credit_limit   NUMERIC(15,2),
    is_active      SMALLINT NOT NULL DEFAULT 1,
    is_deleted     SMALLINT NOT NULL DEFAULT 0,
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

// ── LOT 마스터 ────────────────────────────────────────────────────────────────
`CREATE TABLE IF NOT EXISTS lot_master (
    lot_id        BIGSERIAL PRIMARY KEY,
    lot_no        VARCHAR(30) NOT NULL UNIQUE,
    lot_type      VARCHAR(20) NOT NULL DEFAULT 'RAW',
    material_id   BIGINT,
    supplier_id   BIGINT,
    status        VARCHAR(30) NOT NULL DEFAULT 'RECEIVED',
    origin        VARCHAR(100),
    incoming_date DATE,
    manufacture_dt DATE,
    initial_qty   NUMERIC(10,3) NOT NULL DEFAULT 0,
    current_qty   NUMERIC(10,3) NOT NULL DEFAULT 0,
    unit          VARCHAR(10) NOT NULL DEFAULT 'kg',
    expiry_date   DATE,
    grade         VARCHAR(10),
    memo          TEXT,
    is_deleted    SMALLINT NOT NULL DEFAULT 0,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by    BIGINT
)`,

// ── 입고 검수 ──────────────────────────────────────────────────────────────────
`CREATE TABLE IF NOT EXISTS incoming_plan (
    plan_id             BIGSERIAL PRIMARY KEY,
    plan_no             VARCHAR(30) NOT NULL UNIQUE,
    raw_material_id     BIGINT NOT NULL,
    supplier_id         BIGINT NOT NULL,
    planned_date        DATE NOT NULL,
    planned_qty         NUMERIC(10,3) NOT NULL,
    unit                VARCHAR(10) NOT NULL DEFAULT 'kg',
    actual_arrival_time TIMESTAMP,
    vehicle_no          VARCHAR(20),
    driver_name         VARCHAR(50),
    status              VARCHAR(20) NOT NULL DEFAULT 'PLANNED',
    memo                TEXT,
    is_deleted          SMALLINT NOT NULL DEFAULT 0,
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by          BIGINT
)`,

`CREATE TABLE IF NOT EXISTS incoming_inspection (
    inspection_id     BIGSERIAL PRIMARY KEY,
    inspection_no     VARCHAR(30) NOT NULL UNIQUE,
    plan_id           BIGINT NOT NULL,
    inspector_id      BIGINT,
    actual_qty        NUMERIC(10,3),
    unit              VARCHAR(10) DEFAULT 'kg',
    temperature       NUMERIC(5,2),
    appearance        VARCHAR(20),
    odor              VARCHAR(20),
    packaging         VARCHAR(20),
    freshness         INT,
    pesticide_result  VARCHAR(20),
    microbial_result  VARCHAR(20),
    overall_result    VARCHAR(20) DEFAULT 'PENDING',
    accepted_qty      NUMERIC(10,3),
    rejected_qty      NUMERIC(10,3) DEFAULT 0,
    storage_location  VARCHAR(100),
    storage_temp      NUMERIC(5,2),
    completion_notes  TEXT,
    memo              TEXT,
    status            VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    completed_at      TIMESTAMP,
    completed_by      BIGINT,
    is_deleted        SMALLINT NOT NULL DEFAULT 0,
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by        BIGINT
)`,

`CREATE TABLE IF NOT EXISTS inspection_photo (
    photo_id       BIGSERIAL PRIMARY KEY,
    inspection_id  BIGINT NOT NULL,
    file_key       VARCHAR(500) NOT NULL,
    file_name      VARCHAR(255),
    status         VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    is_deleted     SMALLINT NOT NULL DEFAULT 0,
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by     BIGINT,
    UNIQUE (inspection_id, file_name)
)`,

// ── 재고 ──────────────────────────────────────────────────────────────────────
`CREATE TABLE IF NOT EXISTS inventory (
    inventory_id    BIGSERIAL PRIMARY KEY,
    lot_id          BIGINT NOT NULL,
    inventory_type  VARCHAR(20) NOT NULL,
    item_type       VARCHAR(20) NOT NULL,
    item_id         BIGINT NOT NULL,
    quantity        NUMERIC(10,3) NOT NULL DEFAULT 0,
    unit            VARCHAR(10) NOT NULL DEFAULT 'kg',
    location        VARCHAR(100),
    status          VARCHAR(20) NOT NULL DEFAULT 'STORED',
    is_deleted      SMALLINT NOT NULL DEFAULT 0,
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by      BIGINT
)`,

`CREATE TABLE IF NOT EXISTS inventory_safety_stock (
    safety_id   BIGSERIAL PRIMARY KEY,
    item_type   VARCHAR(20) NOT NULL,
    item_id     BIGINT NOT NULL,
    safety_stock NUMERIC(10,3) NOT NULL DEFAULT 0,
    unit        VARCHAR(10) NOT NULL DEFAULT 'kg',
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (item_type, item_id)
)`,

`CREATE TABLE IF NOT EXISTS inventory_transaction (
    transaction_id   BIGSERIAL PRIMARY KEY,
    transaction_no   VARCHAR(50) NOT NULL,
    transaction_type VARCHAR(30) NOT NULL,
    lot_id           BIGINT NOT NULL,
    item_type        VARCHAR(20),
    item_id          BIGINT,
    quantity         NUMERIC(10,3) NOT NULL,
    unit             VARCHAR(10) DEFAULT 'kg',
    from_location    VARCHAR(100),
    to_location      VARCHAR(100),
    reason           VARCHAR(255),
    is_deleted       SMALLINT NOT NULL DEFAULT 0,
    created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by       BIGINT
)`,

// ── 출하 ──────────────────────────────────────────────────────────────────────
`CREATE TABLE IF NOT EXISTS shipment_plan (
    plan_id          BIGSERIAL PRIMARY KEY,
    shipment_no      VARCHAR(30) NOT NULL UNIQUE,
    customer_id      BIGINT NOT NULL,
    planned_date     DATE NOT NULL,
    deadline         TIMESTAMP,
    actual_ship_date TIMESTAMP,
    vehicle_no       VARCHAR(20),
    driver_name      VARCHAR(50),
    driver_phone     VARCHAR(20),
    waybill_no       VARCHAR(50),
    delivery_note    TEXT,
    urgency          VARCHAR(10) NOT NULL DEFAULT 'NORMAL',
    status           VARCHAR(20) NOT NULL DEFAULT 'PLANNED',
    shipped_by       BIGINT,
    is_deleted       SMALLINT NOT NULL DEFAULT 0,
    created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by       BIGINT
)`,

`CREATE TABLE IF NOT EXISTS shipment_item (
    item_id     BIGSERIAL PRIMARY KEY,
    plan_id     BIGINT NOT NULL,
    product_id  BIGINT,
    lot_no      VARCHAR(30),
    planned_qty NUMERIC(10,3) NOT NULL,
    actual_qty  NUMERIC(10,3),
    unit        VARCHAR(10) NOT NULL DEFAULT '팩',
    temperature NUMERIC(5,2),
    is_deleted  SMALLINT NOT NULL DEFAULT 0,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

// ── 공정 ──────────────────────────────────────────────────────────────────────
`CREATE TABLE IF NOT EXISTS work_order (
    wo_id        BIGSERIAL PRIMARY KEY,
    wo_no        VARCHAR(30) NOT NULL UNIQUE,
    lot_id       BIGINT NOT NULL,
    wo_type      VARCHAR(30),
    planned_qty  NUMERIC(10,3),
    actual_qty   NUMERIC(10,3),
    actual_start TIMESTAMP,
    actual_end   TIMESTAMP,
    status       VARCHAR(20) NOT NULL DEFAULT 'PLANNED',
    is_deleted   SMALLINT NOT NULL DEFAULT 0,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS salting_process (
    salting_id         BIGSERIAL PRIMARY KEY,
    lot_id             BIGINT NOT NULL,
    start_dt           TIMESTAMP,
    end_dt             TIMESTAMP,
    fish_weight_kg     NUMERIC(10,3),
    weight_after_kg    NUMERIC(10,3),
    salt_ratio_pct     NUMERIC(5,2),
    water_temp_c       NUMERIC(5,2),
    duration_hours     NUMERIC(6,2),
    final_salt_measure NUMERIC(5,2),
    quality_score      INT,
    result             VARCHAR(20),
    worker_id          BIGINT,
    is_deleted         SMALLINT NOT NULL DEFAULT 0,
    created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS washing_process (
    washing_id    BIGSERIAL PRIMARY KEY,
    lot_id        BIGINT NOT NULL,
    start_dt      TIMESTAMP,
    end_dt        TIMESTAMP,
    fish_qty_kg   NUMERIC(10,3),
    water_temp_c  NUMERIC(5,2),
    chlorine_ppm  NUMERIC(6,2),
    ccp_compliant SMALLINT DEFAULT 0,
    result        VARCHAR(20),
    worker_id     BIGINT,
    is_deleted    SMALLINT NOT NULL DEFAULT 0,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS metal_detection_log (
    detect_id         BIGSERIAL PRIMARY KEY,
    lot_id            BIGINT NOT NULL,
    inspect_dt        TIMESTAMP,
    inspected_qty     NUMERIC(10,3),
    passed_qty        NUMERIC(10,3),
    rejected_qty      NUMERIC(10,3),
    fe_sensitivity_mm NUMERIC(4,1),
    sus_sensitivity_mm NUMERIC(4,1),
    result            VARCHAR(20),
    worker_id         BIGINT,
    is_deleted        SMALLINT NOT NULL DEFAULT 0,
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS packaging_result (
    packaging_id  BIGSERIAL PRIMARY KEY,
    packaging_no  VARCHAR(30) NOT NULL,
    lot_id        BIGINT NOT NULL,
    packed_qty    NUMERIC(10,3),
    unit          VARCHAR(10),
    status        VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS',
    is_deleted    SMALLINT NOT NULL DEFAULT 0,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

// ── AI ────────────────────────────────────────────────────────────────────────
`CREATE TABLE IF NOT EXISTS ai_query_log (
    log_id            BIGSERIAL PRIMARY KEY,
    session_id        VARCHAR(100) NOT NULL,
    role              VARCHAR(20) NOT NULL,
    content           TEXT NOT NULL,
    user_id           BIGINT,
    response_time_sec NUMERIC(6,3),
    sources_json      JSONB,
    is_deleted        SMALLINT NOT NULL DEFAULT 0,
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,

`CREATE TABLE IF NOT EXISTS salting_ai_recommendation (
    rec_id                 BIGSERIAL PRIMARY KEY,
    raw_material_id        BIGINT,
    input_qty              NUMERIC(10,3),
    input_unit             VARCHAR(10) DEFAULT 'kg',
    freshness              INT,
    initial_temp           NUMERIC(5,2),
    target_product_id      BIGINT,
    recommended_salt_conc  NUMERIC(5,2),
    recommended_temp       NUMERIC(5,2),
    recommended_duration   INT,
    confidence_score       NUMERIC(4,3),
    basis                  TEXT,
    is_deleted             SMALLINT NOT NULL DEFAULT 0,
    created_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by             BIGINT
)`,

// ── 인덱스 ────────────────────────────────────────────────────────────────────
`CREATE INDEX IF NOT EXISTS idx_lot_master_lot_no    ON lot_master (lot_no)`,
`CREATE INDEX IF NOT EXISTS idx_lot_master_status    ON lot_master (status)`,
`CREATE INDEX IF NOT EXISTS idx_incoming_plan_date   ON incoming_plan (planned_date)`,
`CREATE INDEX IF NOT EXISTS idx_incoming_plan_status ON incoming_plan (status)`,
`CREATE INDEX IF NOT EXISTS idx_inventory_lot_id     ON inventory (lot_id)`,
`CREATE INDEX IF NOT EXISTS idx_inventory_item       ON inventory (item_type, item_id)`,
`CREATE INDEX IF NOT EXISTS idx_inv_txn_lot          ON inventory_transaction (lot_id)`,
`CREATE INDEX IF NOT EXISTS idx_inv_txn_at           ON inventory_transaction (created_at)`,
`CREATE INDEX IF NOT EXISTS idx_shipment_date        ON shipment_plan (planned_date)`,
`CREATE INDEX IF NOT EXISTS idx_shipment_status      ON shipment_plan (status)`,
`CREATE INDEX IF NOT EXISTS idx_ai_log_session       ON ai_query_log (session_id)`,
`CREATE INDEX IF NOT EXISTS idx_salting_rec_material ON salting_ai_recommendation (raw_material_id)`,
];

// ── 시드 데이터 ────────────────────────────────────────────────────────────────
const SEED = `
INSERT INTO role (role_code, role_name) VALUES
  ('ADMIN',      '시스템 관리자'),
  ('MANAGER',    '공장장'),
  ('SUPERVISOR', '반장'),
  ('WORKER',     '작업자'),
  ('EXECUTIVE',  '경영진')
ON CONFLICT (role_code) DO NOTHING;
`;

async function migrate() {
  const client = await pool.connect();
  try {
    for (const stmt of TABLES) {
      await client.query(stmt);
      const name = stmt.match(/TABLE\s+(?:IF NOT EXISTS\s+)?"?(\w+)"?/i)?.[1] ?? '';
      logger.info(`OK: ${name}`);
    }
    await client.query(SEED);
    logger.info('Seed data OK');
    logger.info('PostgreSQL migration completed.');
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch((err) => {
  logger.error('Migration failed:', err.message);
  process.exit(1);
});
