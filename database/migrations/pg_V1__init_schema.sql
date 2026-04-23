-- ============================================================
-- 천보수산 AI MES - PostgreSQL 초기 스키마
-- Version   : V1
-- Date      : 2026-04-20
-- Target    : PostgreSQL 14+
-- Encoding  : UTF8
-- ============================================================
-- 실행 전 DB 생성:
--   createdb -U postgres chunbo_mes
-- 실행:
--   psql -U postgres -d chunbo_mes -f pg_V1__init_schema.sql
-- ============================================================

-- ============================================================
-- updated_at 자동 갱신 트리거 함수
-- ============================================================
CREATE OR REPLACE FUNCTION fn_update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- ENUM 타입 정의 (공통 재사용)
-- ============================================================
CREATE TYPE grade_enum            AS ENUM ('A','B','C','D');
CREATE TYPE season_enum           AS ENUM ('SPRING','SUMMER','AUTUMN','WINTER');
CREATE TYPE pass_fail_redo_enum   AS ENUM ('PASS','FAIL','REDO');
CREATE TYPE pass_fail_partial_enum AS ENUM ('PASS','FAIL','PARTIAL');

-- 제품/원료
CREATE TYPE product_category_enum  AS ENUM ('GUL','ANG','GG','MIX','OTHER');
CREATE TYPE material_category_enum AS ENUM ('FISH','SHELLFISH','SALT','ADDITIVE','PACKAGING','OTHER');
CREATE TYPE storage_method_enum    AS ENUM ('FROZEN','REFRIGERATED','ROOM_TEMP','SALTED');

-- 고객/설비
CREATE TYPE sales_channel_enum  AS ENUM ('DIRECT','ONLINE','WHOLESALE','RETAIL','EXPORT','OTHER');
CREATE TYPE equipment_type_enum AS ENUM ('FREEZER','REFRIGERATOR','SALTING_TANK','WASHING',
                                          'DRYER','METAL_DETECTOR','PACKAGING','CONVEYOR','OTHER');
CREATE TYPE process_area_enum   AS ENUM ('INCOMING','STORAGE','THAWING','SORTING','SALTING',
                                          'STRINGING','WASHING','DRYING','PACKAGING','SHIPPING');
CREATE TYPE equipment_status_enum AS ENUM ('NORMAL','FAULT','MAINTENANCE','IDLE');

-- LOT
CREATE TYPE lot_type_enum AS ENUM ('RAW','WIP','FINISHED');
CREATE TYPE lot_status_enum AS ENUM (
    'RECEIVED','IN_STORAGE','IN_PROCESS','THAWING','SORTING',
    'SALTING','STRINGING','WASHING','DRYING','FREEZING',
    'PACKAGING','INSPECTING','METAL_DETECT','FINISHED',
    'IN_STOCK','SHIPPED','QUARANTINE','REJECTED'
);
CREATE TYPE lot_link_type_enum AS ENUM ('SPLIT','MERGE','CONVERT');

-- 입고
CREATE TYPE incoming_plan_status_enum  AS ENUM ('PLANNED','CONFIRMED','RECEIVED','PARTIAL','CANCELLED');
CREATE TYPE overall_grade_enum         AS ENUM ('A','B','C','D','REJECT');
CREATE TYPE inspect_result_enum        AS ENUM ('PASS','FAIL','CONDITIONAL');
CREATE TYPE inspect_item_type_enum     AS ENUM ('APPEARANCE','SMELL','FRESHNESS','WEIGHT','TEMP',
                                                 'BACTERIA','HEAVY_METAL','MOISTURE','SALT','OTHER');
CREATE TYPE item_result_enum           AS ENUM ('PASS','FAIL','N/A');
CREATE TYPE temp_alarm_type_enum       AS ENUM ('HIGH','LOW','SENSOR_ERROR','DOOR_OPEN');

-- 작업/공정
CREATE TYPE wo_type_enum     AS ENUM ('THAWING','SORTING','SALTING','STRINGING',
                                       'WASHING','DRYING','FREEZING','PACKAGING');
CREATE TYPE wo_status_enum   AS ENUM ('PLANNED','IN_PROGRESS','COMPLETED','PAUSED','CANCELLED');

-- 재고/출하
CREATE TYPE inventory_status_enum   AS ENUM ('NORMAL','RESERVED','HOLD','EXPIRED');
CREATE TYPE inv_tx_type_enum        AS ENUM ('IN','OUT','ADJUST','MOVE','RESERVE','RELEASE','EXPIRED');
CREATE TYPE delivery_temp_enum      AS ENUM ('FROZEN','REFRIGERATED','ROOM_TEMP');
CREATE TYPE shipment_status_enum    AS ENUM ('PLANNED','CONFIRMED','PICKING','SHIPPED','DELIVERED','CANCELLED');

-- 설비관리
CREATE TYPE equip_inspect_type_enum   AS ENUM ('DAILY','WEEKLY','MONTHLY','ANNUAL','SPECIAL');
CREATE TYPE equip_inspect_result_enum AS ENUM ('NORMAL','MINOR_ISSUE','MAJOR_ISSUE','FAILED');
CREATE TYPE fault_type_enum           AS ENUM ('MECHANICAL','ELECTRICAL','SENSOR','SOFTWARE','OTHER');
CREATE TYPE severity_enum             AS ENUM ('CRITICAL','HIGH','MEDIUM','LOW');
CREATE TYPE fault_status_enum         AS ENUM ('OPEN','IN_REPAIR','RESOLVED','CLOSED');

-- 시스템/AI
CREATE TYPE syslog_type_enum    AS ENUM ('LOGIN','LOGOUT','CREATE','UPDATE','DELETE','VIEW',
                                          'EXPORT','IMPORT','SYSTEM','ERROR','ALARM');
CREATE TYPE op_result_enum      AS ENUM ('SUCCESS','FAIL','ERROR');
CREATE TYPE alert_type_enum     AS ENUM ('TEMP_HIGH','TEMP_LOW','TEMP_SENSOR_ERR','CCP_FAIL',
                                          'METAL_DETECT','LOT_EXPIRE','STOCK_LOW','EQUIPMENT_FAULT',
                                          'SHIPMENT_DELAY','AI_RECOMMEND','OTHER');
CREATE TYPE alert_severity_enum AS ENUM ('CRITICAL','HIGH','MEDIUM','LOW','INFO');
CREATE TYPE alert_status_enum   AS ENUM ('ACTIVE','ACKNOWLEDGED','RESOLVED','IGNORED');
CREATE TYPE kpi_category_enum   AS ENUM ('GUL','ANG','GG','MIX','ALL');
CREATE TYPE ai_feedback_enum    AS ENUM ('HELPFUL','NOT_HELPFUL','INCORRECT','NO_FEEDBACK');
CREATE TYPE rec_feedback_enum   AS ENUM ('ACCEPTED','MODIFIED','REJECTED','PENDING');


-- ============================================================
-- 3.1 기준정보 테이블
-- ============================================================

CREATE TABLE product_master (
    product_id       BIGSERIAL        NOT NULL,
    product_code     VARCHAR(20)      NOT NULL,
    product_name     VARCHAR(100)     NOT NULL,
    category         product_category_enum NOT NULL,
    unit             VARCHAR(20)      NOT NULL DEFAULT 'kg',
    net_weight_g     NUMERIC(10,2)    NOT NULL,
    pack_count       INTEGER          NOT NULL DEFAULT 1,
    box_qty          INTEGER          NOT NULL DEFAULT 10,
    salt_ratio_min   NUMERIC(5,2),
    salt_ratio_max   NUMERIC(5,2),
    moisture_min     NUMERIC(5,2),
    moisture_max     NUMERIC(5,2),
    shelf_life_days  INTEGER,
    storage_temp_min NUMERIC(4,1),
    storage_temp_max NUMERIC(4,1),
    haccp_ccp_yn     BOOLEAN          NOT NULL DEFAULT FALSE,
    description      TEXT,
    is_active        BOOLEAN          NOT NULL DEFAULT TRUE,
    is_deleted       BOOLEAN          NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by       BIGINT,
    updated_by       BIGINT,
    PRIMARY KEY (product_id),
    UNIQUE (product_code)
);
CREATE INDEX idx_product_category ON product_master (category);
CREATE INDEX idx_product_is_active ON product_master (is_active);
COMMENT ON TABLE product_master IS '제품 마스터 - 굴비/장어/꽃게 완제품 규격 정의';
CREATE TRIGGER trg_product_master_updated_at BEFORE UPDATE ON product_master
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE raw_material_master (
    material_id      BIGSERIAL        NOT NULL,
    material_code    VARCHAR(20)      NOT NULL,
    material_name    VARCHAR(100)     NOT NULL,
    category         material_category_enum NOT NULL,
    species_name     VARCHAR(100),
    origin           VARCHAR(100),
    unit             VARCHAR(20)      NOT NULL DEFAULT 'kg',
    min_grade        grade_enum,
    moisture_limit   NUMERIC(5,2),
    bacteria_limit   VARCHAR(50),
    heavy_metal_yn   BOOLEAN          NOT NULL DEFAULT TRUE,
    storage_method   storage_method_enum NOT NULL DEFAULT 'FROZEN',
    storage_temp_min NUMERIC(4,1),
    storage_temp_max NUMERIC(4,1),
    is_active        BOOLEAN          NOT NULL DEFAULT TRUE,
    is_deleted       BOOLEAN          NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (material_id),
    UNIQUE (material_code)
);
CREATE INDEX idx_rawmat_category ON raw_material_master (category);
COMMENT ON TABLE raw_material_master IS '원료 수산물 마스터 - 참조기/장어/꽃게 등 원료 규격 정의';
CREATE TRIGGER trg_rawmat_updated_at BEFORE UPDATE ON raw_material_master
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE supplier_master (
    supplier_id      BIGSERIAL        NOT NULL,
    supplier_code    VARCHAR(20)      NOT NULL,
    supplier_name    VARCHAR(100)     NOT NULL,
    business_no      VARCHAR(20),
    ceo_name         VARCHAR(50),
    contact_person   VARCHAR(50),
    phone            VARCHAR(20),
    mobile           VARCHAR(20),
    email            VARCHAR(100),
    address          VARCHAR(255),
    supply_items     VARCHAR(255),
    rating           grade_enum       NOT NULL DEFAULT 'B',
    payment_terms    VARCHAR(100),
    haccp_cert_yn    BOOLEAN          NOT NULL DEFAULT FALSE,
    haccp_cert_no    VARCHAR(50),
    haccp_expire_dt  DATE,
    memo             TEXT,
    is_active        BOOLEAN          NOT NULL DEFAULT TRUE,
    is_deleted       BOOLEAN          NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (supplier_id),
    UNIQUE (supplier_code)
);
CREATE INDEX idx_supplier_rating ON supplier_master (rating);
CREATE INDEX idx_supplier_is_active ON supplier_master (is_active);
COMMENT ON TABLE supplier_master IS '공급처 마스터 - 원료 수산물 공급 거래처 정보';
CREATE TRIGGER trg_supplier_updated_at BEFORE UPDATE ON supplier_master
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE customer_master (
    customer_id      BIGSERIAL        NOT NULL,
    customer_code    VARCHAR(20)      NOT NULL,
    customer_name    VARCHAR(100)     NOT NULL,
    business_no      VARCHAR(20),
    ceo_name         VARCHAR(50),
    contact_person   VARCHAR(50),
    phone            VARCHAR(20),
    mobile           VARCHAR(20),
    email            VARCHAR(100),
    address          VARCHAR(255),
    channel          sales_channel_enum NOT NULL DEFAULT 'DIRECT',
    credit_limit     NUMERIC(15,2),
    payment_terms    VARCHAR(100),
    memo             TEXT,
    is_active        BOOLEAN          NOT NULL DEFAULT TRUE,
    is_deleted       BOOLEAN          NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (customer_id),
    UNIQUE (customer_code)
);
CREATE INDEX idx_customer_channel ON customer_master (channel);
CREATE INDEX idx_customer_is_active ON customer_master (is_active);
COMMENT ON TABLE customer_master IS '고객사 마스터 - 완제품 출하 거래처 정보';
CREATE TRIGGER trg_customer_updated_at BEFORE UPDATE ON customer_master
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE equipment_master (
    equipment_id     BIGSERIAL        NOT NULL,
    equipment_code   VARCHAR(20)      NOT NULL,
    equipment_name   VARCHAR(100)     NOT NULL,
    equipment_type   equipment_type_enum NOT NULL,
    process_area     process_area_enum,
    manufacturer     VARCHAR(100),
    model_no         VARCHAR(100),
    serial_no        VARCHAR(100),
    install_date     DATE,
    warranty_expire  DATE,
    next_inspect_dt  DATE,
    inspect_cycle_days INTEGER,
    sensor_id        VARCHAR(50),
    location         VARCHAR(100),
    status           equipment_status_enum NOT NULL DEFAULT 'NORMAL',
    memo             TEXT,
    is_deleted       BOOLEAN          NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (equipment_id),
    UNIQUE (equipment_code)
);
CREATE INDEX idx_equip_type   ON equipment_master (equipment_type);
CREATE INDEX idx_equip_status ON equipment_master (status);
CREATE INDEX idx_equip_area   ON equipment_master (process_area);
COMMENT ON TABLE equipment_master IS '설비 마스터 - 냉동고/염장통/건조기/금속검출기 등 설비 정보';
CREATE TRIGGER trg_equipment_updated_at BEFORE UPDATE ON equipment_master
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE "user" (
    user_id         BIGSERIAL        NOT NULL,
    username        VARCHAR(50)      NOT NULL,
    password_hash   VARCHAR(255)     NOT NULL,
    user_name       VARCHAR(50)      NOT NULL,
    employee_no     VARCHAR(20),
    department      VARCHAR(50),
    position        VARCHAR(50),
    phone           VARCHAR(20),
    email           VARCHAR(100),
    haccp_trained   BOOLEAN          NOT NULL DEFAULT FALSE,
    haccp_train_dt  DATE,
    last_login_at   TIMESTAMP,
    login_fail_cnt  INTEGER          NOT NULL DEFAULT 0,
    is_locked       BOOLEAN          NOT NULL DEFAULT FALSE,
    is_active       BOOLEAN          NOT NULL DEFAULT TRUE,
    is_deleted      BOOLEAN          NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    UNIQUE (username)
);
CREATE INDEX idx_user_employee_no ON "user" (employee_no);
CREATE INDEX idx_user_is_active   ON "user" (is_active);
COMMENT ON TABLE "user" IS '사용자 마스터 - 시스템 접근 작업자 계정';
CREATE TRIGGER trg_user_updated_at BEFORE UPDATE ON "user"
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE role (
    role_id     BIGSERIAL        NOT NULL,
    role_code   VARCHAR(50)      NOT NULL,
    role_name   VARCHAR(100)     NOT NULL,
    description VARCHAR(255),
    is_active   BOOLEAN          NOT NULL DEFAULT TRUE,
    is_deleted  BOOLEAN          NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (role_id),
    UNIQUE (role_code)
);
COMMENT ON TABLE role IS '역할 마스터 - ADMIN/MANAGER/WORKER/VIEWER 등';
CREATE TRIGGER trg_role_updated_at BEFORE UPDATE ON role
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE user_role (
    user_role_id BIGSERIAL   NOT NULL,
    user_id      BIGINT      NOT NULL REFERENCES "user"(user_id),
    role_id      BIGINT      NOT NULL REFERENCES role(role_id),
    granted_at   TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    granted_by   BIGINT,
    is_deleted   BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_role_id),
    UNIQUE (user_id, role_id)
);
COMMENT ON TABLE user_role IS '사용자-역할 매핑 - 사용자별 권한 관리';
CREATE TRIGGER trg_user_role_updated_at BEFORE UPDATE ON user_role
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


-- ============================================================
-- 3.2 입고검수 테이블
-- ============================================================

CREATE TABLE lot_master (
    lot_id        BIGSERIAL       NOT NULL,
    lot_no        VARCHAR(30)     NOT NULL,
    parent_lot_id BIGINT,
    lot_type      lot_type_enum   NOT NULL DEFAULT 'RAW',
    product_id    BIGINT          REFERENCES product_master(product_id),
    material_id   BIGINT          REFERENCES raw_material_master(material_id),
    status        lot_status_enum NOT NULL DEFAULT 'RECEIVED',
    origin        VARCHAR(100),
    supplier_id   BIGINT          REFERENCES supplier_master(supplier_id),
    incoming_date DATE,
    initial_qty   NUMERIC(10,3),
    current_qty   NUMERIC(10,3),
    unit          VARCHAR(10)     NOT NULL DEFAULT 'kg',
    grade         grade_enum,
    expiry_date   DATE,
    manufacture_dt DATE,
    memo          TEXT,
    is_deleted    BOOLEAN         NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by    BIGINT,
    PRIMARY KEY (lot_id),
    UNIQUE (lot_no)
);
CREATE INDEX idx_lot_status        ON lot_master (status);
CREATE INDEX idx_lot_type          ON lot_master (lot_type);
CREATE INDEX idx_lot_incoming_date ON lot_master (incoming_date);
CREATE INDEX idx_lot_supplier_id   ON lot_master (supplier_id);
CREATE INDEX idx_lot_parent_id     ON lot_master (parent_lot_id);
COMMENT ON TABLE lot_master IS 'LOT 마스터 - 원료~완제품 전 공정 추적의 핵심 테이블';
CREATE TRIGGER trg_lot_updated_at BEFORE UPDATE ON lot_master
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE lot_linkage (
    linkage_id    BIGSERIAL          NOT NULL,
    source_lot_id BIGINT             NOT NULL REFERENCES lot_master(lot_id),
    target_lot_id BIGINT             NOT NULL REFERENCES lot_master(lot_id),
    link_type     lot_link_type_enum NOT NULL,
    qty_allocated NUMERIC(10,3),
    linked_at     TIMESTAMP          NOT NULL DEFAULT CURRENT_TIMESTAMP,
    linked_by     BIGINT,
    memo          TEXT,
    is_deleted    BOOLEAN            NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMP          NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP          NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (linkage_id)
);
CREATE INDEX idx_linkage_source ON lot_linkage (source_lot_id);
CREATE INDEX idx_linkage_target ON lot_linkage (target_lot_id);
COMMENT ON TABLE lot_linkage IS 'LOT 연결 이력 - 분할/병합/전환 다대다 관계 추적';
CREATE TRIGGER trg_lot_linkage_updated_at BEFORE UPDATE ON lot_linkage
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE incoming_plan (
    plan_id      BIGSERIAL                   NOT NULL,
    plan_no      VARCHAR(20)                 NOT NULL,
    supplier_id  BIGINT                      NOT NULL REFERENCES supplier_master(supplier_id),
    material_id  BIGINT                      NOT NULL REFERENCES raw_material_master(material_id),
    planned_date DATE                        NOT NULL,
    planned_qty  NUMERIC(10,3)               NOT NULL,
    unit         VARCHAR(10)                 NOT NULL DEFAULT 'kg',
    unit_price   NUMERIC(15,2),
    total_amount NUMERIC(15,2),
    status       incoming_plan_status_enum   NOT NULL DEFAULT 'PLANNED',
    origin       VARCHAR(100),
    vessel_name  VARCHAR(100),
    memo         TEXT,
    is_deleted   BOOLEAN                     NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMP                   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP                   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by   BIGINT,
    PRIMARY KEY (plan_id),
    UNIQUE (plan_no)
);
CREATE INDEX idx_inplan_date        ON incoming_plan (planned_date);
CREATE INDEX idx_inplan_status      ON incoming_plan (status);
CREATE INDEX idx_inplan_supplier_id ON incoming_plan (supplier_id);
COMMENT ON TABLE incoming_plan IS '입고 계획 - 원료 수산물 입고 예정 정보';
CREATE TRIGGER trg_incoming_plan_updated_at BEFORE UPDATE ON incoming_plan
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE incoming_inspection (
    inspection_id  BIGSERIAL             NOT NULL,
    inspection_no  VARCHAR(20)           NOT NULL,
    plan_id        BIGINT                REFERENCES incoming_plan(plan_id),
    lot_id         BIGINT                REFERENCES lot_master(lot_id),
    supplier_id    BIGINT                NOT NULL REFERENCES supplier_master(supplier_id),
    material_id    BIGINT                NOT NULL REFERENCES raw_material_master(material_id),
    inspect_date   TIMESTAMP             NOT NULL,
    received_qty   NUMERIC(10,3)         NOT NULL,
    accepted_qty   NUMERIC(10,3),
    rejected_qty   NUMERIC(10,3),
    unit           VARCHAR(10)           NOT NULL DEFAULT 'kg',
    water_temp_c   NUMERIC(5,2),
    air_temp_c     NUMERIC(5,2),
    overall_grade  overall_grade_enum    NOT NULL DEFAULT 'B',
    result         inspect_result_enum   NOT NULL DEFAULT 'PASS',
    inspector_id   BIGINT                NOT NULL REFERENCES "user"(user_id),
    photo_path     VARCHAR(500),
    certificate_no VARCHAR(100),
    memo           TEXT,
    is_deleted     BOOLEAN               NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMP             NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP             NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (inspection_id),
    UNIQUE (inspection_no)
);
CREATE INDEX idx_inspec_date        ON incoming_inspection (inspect_date);
CREATE INDEX idx_inspec_result      ON incoming_inspection (result);
CREATE INDEX idx_inspec_lot_id      ON incoming_inspection (lot_id);
CREATE INDEX idx_inspec_supplier_id ON incoming_inspection (supplier_id);
COMMENT ON TABLE incoming_inspection IS '입고 검수 - 원료 수령 시 품질 검사 이력';
CREATE TRIGGER trg_incoming_inspection_updated_at BEFORE UPDATE ON incoming_inspection
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE incoming_inspection_item (
    item_id        BIGSERIAL              NOT NULL,
    inspection_id  BIGINT                 NOT NULL REFERENCES incoming_inspection(inspection_id),
    item_type      inspect_item_type_enum NOT NULL,
    item_name      VARCHAR(100)           NOT NULL,
    standard_value VARCHAR(100),
    measured_value VARCHAR(100),
    unit           VARCHAR(20),
    result         item_result_enum       NOT NULL DEFAULT 'PASS',
    memo           TEXT,
    is_deleted     BOOLEAN                NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMP              NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP              NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (item_id)
);
CREATE INDEX idx_inspec_item_inspection_id ON incoming_inspection_item (inspection_id);
CREATE INDEX idx_inspec_item_type          ON incoming_inspection_item (item_type);
COMMENT ON TABLE incoming_inspection_item IS '입고 검수 항목 상세 - 외관/냄새/선도/중량 등 세부 검사 결과';
CREATE TRIGGER trg_inspec_item_updated_at BEFORE UPDATE ON incoming_inspection_item
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE storage_temperature_log (
    log_id        BIGSERIAL           NOT NULL,
    equipment_id  BIGINT              NOT NULL REFERENCES equipment_master(equipment_id),
    lot_id        BIGINT              REFERENCES lot_master(lot_id),
    measured_at   TIMESTAMP(3)        NOT NULL,
    temperature_c NUMERIC(6,2)        NOT NULL,
    humidity_pct  NUMERIC(5,2),
    set_temp_min  NUMERIC(6,2),
    set_temp_max  NUMERIC(6,2),
    is_alarm      BOOLEAN             NOT NULL DEFAULT FALSE,
    alarm_type    temp_alarm_type_enum,
    is_deleted    BOOLEAN             NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (log_id)
);
CREATE INDEX idx_templog_measured_at  ON storage_temperature_log (measured_at);
CREATE INDEX idx_templog_equipment_id ON storage_temperature_log (equipment_id);
CREATE INDEX idx_templog_is_alarm     ON storage_temperature_log (is_alarm);
CREATE INDEX idx_templog_lot_id       ON storage_temperature_log (lot_id);
COMMENT ON TABLE storage_temperature_log IS '보관 온도 로그 - 냉동/냉장 설비 온도 이탈 이력 (InfluxDB 이상건 동기화)';
CREATE TRIGGER trg_templog_updated_at BEFORE UPDATE ON storage_temperature_log
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


-- ============================================================
-- 3.3 생산공정 테이블
-- ============================================================

CREATE TABLE work_order (
    wo_id         BIGSERIAL       NOT NULL,
    wo_no         VARCHAR(20)     NOT NULL,
    wo_type       wo_type_enum    NOT NULL,
    lot_id        BIGINT          NOT NULL REFERENCES lot_master(lot_id),
    product_id    BIGINT          REFERENCES product_master(product_id),
    planned_qty   NUMERIC(10,3)   NOT NULL,
    planned_start TIMESTAMP,
    planned_end   TIMESTAMP,
    actual_start  TIMESTAMP,
    actual_end    TIMESTAMP,
    actual_qty    NUMERIC(10,3),
    loss_qty      NUMERIC(10,3),
    worker_id     BIGINT          REFERENCES "user"(user_id),
    equipment_id  BIGINT          REFERENCES equipment_master(equipment_id),
    status        wo_status_enum  NOT NULL DEFAULT 'PLANNED',
    memo          TEXT,
    is_deleted    BOOLEAN         NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by    BIGINT,
    PRIMARY KEY (wo_id),
    UNIQUE (wo_no)
);
CREATE INDEX idx_wo_type          ON work_order (wo_type);
CREATE INDEX idx_wo_status        ON work_order (status);
CREATE INDEX idx_wo_lot_id        ON work_order (lot_id);
CREATE INDEX idx_wo_planned_start ON work_order (planned_start);
COMMENT ON TABLE work_order IS '작업지시서 - 해동/선별/염장 등 공정별 작업 지시 및 실적';
CREATE TRIGGER trg_work_order_updated_at BEFORE UPDATE ON work_order
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE salting_process (
    salting_id           BIGSERIAL          NOT NULL,
    wo_id                BIGINT             REFERENCES work_order(wo_id),
    lot_id               BIGINT             NOT NULL REFERENCES lot_master(lot_id),
    tank_equipment_id    BIGINT             REFERENCES equipment_master(equipment_id),
    start_dt             TIMESTAMP          NOT NULL,
    end_dt               TIMESTAMP,
    duration_hours       NUMERIC(6,2),
    fish_weight_kg       NUMERIC(10,3)      NOT NULL,
    salt_weight_kg       NUMERIC(10,3)      NOT NULL,
    salt_ratio_pct       NUMERIC(5,2),
    water_temp_c         NUMERIC(5,2),
    air_temp_c           NUMERIC(5,2),
    humidity_pct         NUMERIC(5,2),
    season               season_enum,
    salt_type            VARCHAR(50),
    salt_lot_no          VARCHAR(30),
    initial_salt_measure NUMERIC(5,2),
    final_salt_measure   NUMERIC(5,2),
    moisture_before      NUMERIC(5,2),
    moisture_after       NUMERIC(5,2),
    weight_after_kg      NUMERIC(10,3),
    weight_loss_pct      NUMERIC(5,2),
    quality_score        SMALLINT,
    worker_id            BIGINT             REFERENCES "user"(user_id),
    result               pass_fail_redo_enum NOT NULL DEFAULT 'PASS',
    memo                 TEXT,
    is_deleted           BOOLEAN            NOT NULL DEFAULT FALSE,
    created_at           TIMESTAMP          NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP          NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (salting_id)
);
CREATE INDEX idx_salt_lot_id  ON salting_process (lot_id);
CREATE INDEX idx_salt_start   ON salting_process (start_dt);
CREATE INDEX idx_salt_result  ON salting_process (result);
CREATE INDEX idx_salt_wo_id   ON salting_process (wo_id);
CREATE INDEX idx_salt_season  ON salting_process (season);
COMMENT ON TABLE salting_process IS '염장공정 이력 - AI 염장 최적화 모델 학습의 핵심 데이터. 투입조건/결과 기록';
CREATE TRIGGER trg_salting_updated_at BEFORE UPDATE ON salting_process
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE washing_process (
    washing_id    BIGSERIAL           NOT NULL,
    wo_id         BIGINT              REFERENCES work_order(wo_id),
    lot_id        BIGINT              NOT NULL REFERENCES lot_master(lot_id),
    equipment_id  BIGINT              REFERENCES equipment_master(equipment_id),
    start_dt      TIMESTAMP           NOT NULL,
    end_dt        TIMESTAMP,
    duration_min  INTEGER,
    water_temp_c  NUMERIC(5,2),
    water_flow_lpm NUMERIC(8,2),
    chlorine_ppm  NUMERIC(6,2),
    chlorine_ok   BOOLEAN,
    rinse_count   INTEGER,
    fish_qty_kg   NUMERIC(10,3),
    worker_id     BIGINT              REFERENCES "user"(user_id),
    ccp_compliant BOOLEAN             NOT NULL DEFAULT TRUE,
    result        pass_fail_redo_enum NOT NULL DEFAULT 'PASS',
    memo          TEXT,
    is_deleted    BOOLEAN             NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (washing_id)
);
CREATE INDEX idx_wash_lot_id       ON washing_process (lot_id);
CREATE INDEX idx_wash_start        ON washing_process (start_dt);
CREATE INDEX idx_wash_ccp_compliant ON washing_process (ccp_compliant);
COMMENT ON TABLE washing_process IS '세척공정 이력 - CCP 염소 농도 등 HACCP 핵심 관리점 기록';
CREATE TRIGGER trg_washing_updated_at BEFORE UPDATE ON washing_process
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


-- ============================================================
-- 3.4 품질관리 테이블
-- ============================================================

CREATE TABLE metal_detection_log (
    detect_id          BIGSERIAL              NOT NULL,
    lot_id             BIGINT                 NOT NULL REFERENCES lot_master(lot_id),
    equipment_id       BIGINT                 NOT NULL REFERENCES equipment_master(equipment_id),
    inspect_dt         TIMESTAMP              NOT NULL,
    product_id         BIGINT                 REFERENCES product_master(product_id),
    inspected_qty      INTEGER                NOT NULL,
    passed_qty         INTEGER                NOT NULL,
    rejected_qty       INTEGER                NOT NULL DEFAULT 0,
    fe_sensitivity_mm  NUMERIC(4,2),
    sus_sensitivity_mm NUMERIC(4,2),
    test_piece_yn      BOOLEAN                NOT NULL DEFAULT TRUE,
    test_piece_time    TIMESTAMP,
    belt_speed_mpm     NUMERIC(6,2),
    worker_id          BIGINT                 REFERENCES "user"(user_id),
    result             pass_fail_partial_enum NOT NULL DEFAULT 'PASS',
    reject_action      VARCHAR(255),
    memo               TEXT,
    is_deleted         BOOLEAN                NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMP              NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMP              NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (detect_id)
);
CREATE INDEX idx_metal_lot_id    ON metal_detection_log (lot_id);
CREATE INDEX idx_metal_inspect   ON metal_detection_log (inspect_dt);
CREATE INDEX idx_metal_result    ON metal_detection_log (result);
COMMENT ON TABLE metal_detection_log IS '금속검출 이력 - CCP 전수 검사 결과. HACCP 필수 기록';
CREATE TRIGGER trg_metal_updated_at BEFORE UPDATE ON metal_detection_log
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE packaging_result (
    pkg_id          BIGSERIAL              NOT NULL,
    pkg_no          VARCHAR(20)            NOT NULL,
    wo_id           BIGINT                 REFERENCES work_order(wo_id),
    source_lot_id   BIGINT                 NOT NULL REFERENCES lot_master(lot_id),
    finished_lot_id BIGINT                 REFERENCES lot_master(lot_id),
    product_id      BIGINT                 NOT NULL REFERENCES product_master(product_id),
    equipment_id    BIGINT                 REFERENCES equipment_master(equipment_id),
    pkg_start_dt    TIMESTAMP              NOT NULL,
    pkg_end_dt      TIMESTAMP,
    planned_qty     INTEGER,
    actual_qty      INTEGER,
    defect_qty      INTEGER                NOT NULL DEFAULT 0,
    seal_temp_c     NUMERIC(6,2),
    seal_pressure   NUMERIC(6,2),
    vacuum_kpa      NUMERIC(6,2),
    label_checked   BOOLEAN                NOT NULL DEFAULT TRUE,
    expiry_date     DATE,
    manufacture_dt  DATE,
    worker_id       BIGINT                 REFERENCES "user"(user_id),
    result          pass_fail_partial_enum NOT NULL DEFAULT 'PASS',
    memo            TEXT,
    is_deleted      BOOLEAN                NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP              NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP              NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (pkg_id),
    UNIQUE (pkg_no)
);
CREATE INDEX idx_pkg_source_lot  ON packaging_result (source_lot_id);
CREATE INDEX idx_pkg_finished_lot ON packaging_result (finished_lot_id);
CREATE INDEX idx_pkg_start_dt    ON packaging_result (pkg_start_dt);
CREATE INDEX idx_pkg_product_id  ON packaging_result (product_id);
COMMENT ON TABLE packaging_result IS '포장 실적 - 열성형 포장기 포장 이력 및 라벨링 기록';
CREATE TRIGGER trg_packaging_updated_at BEFORE UPDATE ON packaging_result
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


-- ============================================================
-- 3.5 재고/출하 테이블
-- ============================================================

CREATE TABLE inventory (
    inventory_id  BIGSERIAL             NOT NULL,
    lot_id        BIGINT                NOT NULL REFERENCES lot_master(lot_id),
    inv_type      lot_type_enum         NOT NULL,
    product_id    BIGINT                REFERENCES product_master(product_id),
    material_id   BIGINT                REFERENCES raw_material_master(material_id),
    location_code VARCHAR(50),
    quantity      NUMERIC(10,3)         NOT NULL,
    unit          VARCHAR(10)           NOT NULL DEFAULT 'kg',
    reserved_qty  NUMERIC(10,3)         NOT NULL DEFAULT 0,
    available_qty NUMERIC(10,3)         GENERATED ALWAYS AS (quantity - reserved_qty) STORED,
    avg_unit_cost NUMERIC(15,4),
    total_cost    NUMERIC(15,2),
    expiry_date   DATE,
    last_move_dt  TIMESTAMP,
    status        inventory_status_enum NOT NULL DEFAULT 'NORMAL',
    is_deleted    BOOLEAN               NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMP             NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP             NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (inventory_id),
    UNIQUE (lot_id, location_code)
);
CREATE INDEX idx_inv_type        ON inventory (inv_type);
CREATE INDEX idx_inv_status      ON inventory (status);
CREATE INDEX idx_inv_expiry      ON inventory (expiry_date);
CREATE INDEX idx_inv_product_id  ON inventory (product_id);
COMMENT ON TABLE inventory IS '재고 현황 - LOT별 원료/완제품 실시간 재고 수량 및 위치';
CREATE TRIGGER trg_inventory_updated_at BEFORE UPDATE ON inventory
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE inventory_transaction (
    tx_id         BIGSERIAL         NOT NULL,
    tx_no         VARCHAR(20)       NOT NULL,
    lot_id        BIGINT            NOT NULL REFERENCES lot_master(lot_id),
    tx_type       inv_tx_type_enum  NOT NULL,
    ref_type      VARCHAR(50),
    ref_id        BIGINT,
    from_location VARCHAR(50),
    to_location   VARCHAR(50),
    qty_before    NUMERIC(10,3),
    qty_change    NUMERIC(10,3)     NOT NULL,
    qty_after     NUMERIC(10,3),
    unit          VARCHAR(10)       NOT NULL DEFAULT 'kg',
    unit_cost     NUMERIC(15,4),
    reason        VARCHAR(255),
    worker_id     BIGINT            REFERENCES "user"(user_id),
    tx_dt         TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_deleted    BOOLEAN           NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (tx_id),
    UNIQUE (tx_no)
);
CREATE INDEX idx_invtx_lot_id  ON inventory_transaction (lot_id);
CREATE INDEX idx_invtx_type    ON inventory_transaction (tx_type);
CREATE INDEX idx_invtx_dt      ON inventory_transaction (tx_dt);
CREATE INDEX idx_invtx_ref     ON inventory_transaction (ref_type, ref_id);
COMMENT ON TABLE inventory_transaction IS '재고 이동 이력 - 입고/출고/이동/조정 전 이력 관리 (감사 추적)';
CREATE TRIGGER trg_invtx_updated_at BEFORE UPDATE ON inventory_transaction
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE shipment_plan (
    ship_plan_id  BIGSERIAL            NOT NULL,
    plan_no       VARCHAR(20)          NOT NULL,
    customer_id   BIGINT               NOT NULL REFERENCES customer_master(customer_id),
    product_id    BIGINT               NOT NULL REFERENCES product_master(product_id),
    planned_date  DATE                 NOT NULL,
    planned_qty   INTEGER              NOT NULL,
    unit_price    NUMERIC(15,2),
    total_amount  NUMERIC(15,2),
    delivery_addr VARCHAR(255),
    vehicle_no    VARCHAR(20),
    driver_name   VARCHAR(50),
    delivery_temp delivery_temp_enum,
    status        shipment_status_enum NOT NULL DEFAULT 'PLANNED',
    memo          TEXT,
    is_deleted    BOOLEAN              NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMP            NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP            NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by    BIGINT,
    PRIMARY KEY (ship_plan_id),
    UNIQUE (plan_no)
);
CREATE INDEX idx_shipplan_date        ON shipment_plan (planned_date);
CREATE INDEX idx_shipplan_status      ON shipment_plan (status);
CREATE INDEX idx_shipplan_customer_id ON shipment_plan (customer_id);
COMMENT ON TABLE shipment_plan IS '출하 계획 - 고객별 납기 일정 및 출하 예정 정보';
CREATE TRIGGER trg_shipplan_updated_at BEFORE UPDATE ON shipment_plan
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE shipment_result (
    ship_result_id   BIGSERIAL  NOT NULL,
    result_no        VARCHAR(20) NOT NULL,
    ship_plan_id     BIGINT      REFERENCES shipment_plan(ship_plan_id),
    customer_id      BIGINT      NOT NULL REFERENCES customer_master(customer_id),
    lot_id           BIGINT      NOT NULL REFERENCES lot_master(lot_id),
    product_id       BIGINT      NOT NULL REFERENCES product_master(product_id),
    shipped_at       TIMESTAMP   NOT NULL,
    shipped_qty      INTEGER     NOT NULL,
    unit_price       NUMERIC(15,2),
    total_amount     NUMERIC(15,2),
    delivery_addr    VARCHAR(255),
    vehicle_no       VARCHAR(20),
    driver_name      VARCHAR(50),
    delivery_started TIMESTAMP,
    delivery_arrived TIMESTAMP,
    delivery_temp_c  NUMERIC(5,2),
    invoice_no       VARCHAR(50),
    worker_id        BIGINT      REFERENCES "user"(user_id),
    memo             TEXT,
    is_deleted       BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ship_result_id),
    UNIQUE (result_no)
);
CREATE INDEX idx_shipres_shipped_at  ON shipment_result (shipped_at);
CREATE INDEX idx_shipres_customer_id ON shipment_result (customer_id);
CREATE INDEX idx_shipres_lot_id      ON shipment_result (lot_id);
CREATE INDEX idx_shipres_product_id  ON shipment_result (product_id);
COMMENT ON TABLE shipment_result IS '출하 실적 - 실제 출하 완료 이력 및 배송 추적 정보';
CREATE TRIGGER trg_shipres_updated_at BEFORE UPDATE ON shipment_result
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


-- ============================================================
-- 3.6 설비관리 테이블
-- ============================================================

CREATE TABLE equipment_inspection (
    ei_id           BIGSERIAL                  NOT NULL,
    equipment_id    BIGINT                     NOT NULL REFERENCES equipment_master(equipment_id),
    inspect_type    equip_inspect_type_enum    NOT NULL,
    inspect_dt      TIMESTAMP                  NOT NULL,
    inspector_id    BIGINT                     NOT NULL REFERENCES "user"(user_id),
    checklist       JSONB,
    result          equip_inspect_result_enum  NOT NULL,
    action_taken    TEXT,
    next_inspect_dt DATE,
    photo_path      VARCHAR(500),
    memo            TEXT,
    is_deleted      BOOLEAN                    NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP                  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP                  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ei_id)
);
CREATE INDEX idx_equipinsp_equipment_id ON equipment_inspection (equipment_id);
CREATE INDEX idx_equipinsp_dt           ON equipment_inspection (inspect_dt);
CREATE INDEX idx_equipinsp_result       ON equipment_inspection (result);
COMMENT ON TABLE equipment_inspection IS '설비 점검 이력 - 일상/정기/특별 점검 결과 및 조치 기록';
CREATE TRIGGER trg_equipinsp_updated_at BEFORE UPDATE ON equipment_inspection
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE equipment_fault (
    fault_id        BIGSERIAL          NOT NULL,
    equipment_id    BIGINT             NOT NULL REFERENCES equipment_master(equipment_id),
    fault_type      fault_type_enum    NOT NULL,
    fault_dt        TIMESTAMP          NOT NULL,
    detected_by     BIGINT             REFERENCES "user"(user_id),
    symptom         TEXT               NOT NULL,
    cause           TEXT,
    severity        severity_enum      NOT NULL DEFAULT 'MEDIUM',
    repair_start_dt TIMESTAMP,
    repair_end_dt   TIMESTAMP,
    downtime_min    INTEGER,
    repair_action   TEXT,
    repaired_by     VARCHAR(100),
    repair_cost     NUMERIC(15,2),
    parts_replaced  VARCHAR(500),
    status          fault_status_enum  NOT NULL DEFAULT 'OPEN',
    memo            TEXT,
    is_deleted      BOOLEAN            NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP          NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP          NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (fault_id)
);
CREATE INDEX idx_fault_equipment_id ON equipment_fault (equipment_id);
CREATE INDEX idx_fault_dt           ON equipment_fault (fault_dt);
CREATE INDEX idx_fault_severity     ON equipment_fault (severity);
CREATE INDEX idx_fault_status       ON equipment_fault (status);
COMMENT ON TABLE equipment_fault IS '설비 고장 이력 - 고장 발생~수리 완료까지 이력 및 원인 분석';
CREATE TRIGGER trg_fault_updated_at BEFORE UPDATE ON equipment_fault
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


-- ============================================================
-- 3.7 시스템/사용자 테이블
-- ============================================================

CREATE TABLE system_log (
    log_id       BIGSERIAL        NOT NULL,
    user_id      BIGINT,
    log_type     syslog_type_enum NOT NULL,
    module       VARCHAR(50),
    action       VARCHAR(100)     NOT NULL,
    target_table VARCHAR(100),
    target_id    BIGINT,
    old_value    JSONB,
    new_value    JSONB,
    ip_address   VARCHAR(45),
    user_agent   VARCHAR(500),
    result       op_result_enum   NOT NULL DEFAULT 'SUCCESS',
    error_msg    TEXT,
    log_dt       TIMESTAMP(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_deleted   BOOLEAN          NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (log_id)
);
CREATE INDEX idx_syslog_user_id ON system_log (user_id);
CREATE INDEX idx_syslog_type    ON system_log (log_type);
CREATE INDEX idx_syslog_dt      ON system_log (log_dt);
CREATE INDEX idx_syslog_module  ON system_log (module);
CREATE INDEX idx_syslog_target  ON system_log (target_table, target_id);
COMMENT ON TABLE system_log IS '시스템 로그 - 모든 사용자 행위 및 시스템 이벤트 감사 추적';
CREATE TRIGGER trg_syslog_updated_at BEFORE UPDATE ON system_log
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE alert_log (
    alert_id        BIGSERIAL           NOT NULL,
    alert_type      alert_type_enum     NOT NULL,
    severity        alert_severity_enum NOT NULL DEFAULT 'MEDIUM',
    module          VARCHAR(50),
    ref_table       VARCHAR(100),
    ref_id          BIGINT,
    lot_id          BIGINT              REFERENCES lot_master(lot_id),
    equipment_id    BIGINT              REFERENCES equipment_master(equipment_id),
    title           VARCHAR(200)        NOT NULL,
    message         TEXT                NOT NULL,
    occurred_at     TIMESTAMP(3)        NOT NULL,
    acknowledged_at TIMESTAMP,
    acknowledged_by BIGINT              REFERENCES "user"(user_id),
    resolved_at     TIMESTAMP,
    resolved_by     BIGINT,
    resolve_action  TEXT,
    status          alert_status_enum   NOT NULL DEFAULT 'ACTIVE',
    notify_channels VARCHAR(200),
    is_deleted      BOOLEAN             NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (alert_id)
);
CREATE INDEX idx_alert_type        ON alert_log (alert_type);
CREATE INDEX idx_alert_severity    ON alert_log (severity);
CREATE INDEX idx_alert_status      ON alert_log (status);
CREATE INDEX idx_alert_occurred_at ON alert_log (occurred_at);
CREATE INDEX idx_alert_lot_id      ON alert_log (lot_id);
COMMENT ON TABLE alert_log IS '알림/알람 이력 - 온도이탈/CCP위반/금속검출 등 모든 알람 관리';
CREATE TRIGGER trg_alert_updated_at BEFORE UPDATE ON alert_log
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


-- ============================================================
-- 3.8 KPI/AI 테이블
-- ============================================================

CREATE TABLE kpi_daily (
    kpi_id                 BIGSERIAL         NOT NULL,
    kpi_date               DATE              NOT NULL,
    category               kpi_category_enum NOT NULL DEFAULT 'ALL',
    production_plan_kg     NUMERIC(12,3),
    production_actual_kg   NUMERIC(12,3),
    production_rate_pct    NUMERIC(5,2),
    incoming_inspect_cnt   INTEGER,
    incoming_pass_cnt      INTEGER,
    incoming_pass_rate     NUMERIC(5,2),
    ccp_total_cnt          INTEGER,
    ccp_comply_cnt         INTEGER,
    ccp_comply_rate        NUMERIC(5,2),
    metal_inspect_cnt      INTEGER,
    metal_detect_cnt       INTEGER,
    metal_detect_rate      NUMERIC(7,4),
    temp_alarm_cnt         INTEGER,
    temp_alarm_resolve_min NUMERIC(8,2),
    equipment_fault_cnt    INTEGER,
    equipment_downtime_min INTEGER,
    equipment_availability NUMERIC(5,2),
    shipment_plan_cnt      INTEGER,
    shipment_actual_cnt    INTEGER,
    shipment_ontime_rate   NUMERIC(5,2),
    shipment_amount        NUMERIC(15,2),
    raw_stock_kg           NUMERIC(12,3),
    finished_stock_qty     INTEGER,
    calculated_at          TIMESTAMP,
    is_deleted             BOOLEAN           NOT NULL DEFAULT FALSE,
    created_at             TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (kpi_id),
    UNIQUE (kpi_date, category)
);
CREATE INDEX idx_kpi_date ON kpi_daily (kpi_date);
COMMENT ON TABLE kpi_daily IS '일별 KPI 집계 - 생산/품질/설비/출하 핵심 지표 일일 배치 집계';
CREATE TRIGGER trg_kpi_updated_at BEFORE UPDATE ON kpi_daily
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE ai_query_log (
    query_id        BIGSERIAL        NOT NULL,
    session_id      VARCHAR(100)     NOT NULL,
    user_id         BIGINT           REFERENCES "user"(user_id),
    query_text      TEXT             NOT NULL,
    query_lang      VARCHAR(10)      NOT NULL DEFAULT 'ko',
    intent          VARCHAR(100),
    context_lots    JSONB,
    rag_sources     JSONB,
    sql_generated   TEXT,
    response_text   TEXT,
    response_tokens INTEGER,
    latency_ms      INTEGER,
    model_name      VARCHAR(100),
    feedback        ai_feedback_enum DEFAULT 'NO_FEEDBACK',
    queried_at      TIMESTAMP(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_deleted      BOOLEAN          NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (query_id)
);
CREATE INDEX idx_aiquery_user_id   ON ai_query_log (user_id);
CREATE INDEX idx_aiquery_session   ON ai_query_log (session_id);
CREATE INDEX idx_aiquery_queried   ON ai_query_log (queried_at);
CREATE INDEX idx_aiquery_intent    ON ai_query_log (intent);
COMMENT ON TABLE ai_query_log IS 'AI Agent 질의 이력 - RAG 기반 현장 질의응답 로그 및 성능 추적';
CREATE TRIGGER trg_aiquery_updated_at BEFORE UPDATE ON ai_query_log
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();


CREATE TABLE salting_ai_recommendation (
    rec_id             BIGSERIAL        NOT NULL,
    lot_id             BIGINT           NOT NULL REFERENCES lot_master(lot_id),
    requested_by       BIGINT           REFERENCES "user"(user_id),
    requested_at       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fish_weight_kg     NUMERIC(10,3),
    current_temp_c     NUMERIC(5,2),
    current_humidity   NUMERIC(5,2),
    season             season_enum,
    fish_grade         grade_enum,
    target_product_id  BIGINT           REFERENCES product_master(product_id),
    rec_salt_ratio_pct NUMERIC(5,2),
    rec_duration_hours NUMERIC(6,2),
    rec_salt_weight_kg NUMERIC(10,3),
    rec_water_temp_c   NUMERIC(5,2),
    confidence_score   NUMERIC(5,4),
    predicted_quality  SMALLINT,
    model_version      VARCHAR(50),
    similar_lot_refs   JSONB,
    rec_reason         TEXT,
    applied            BOOLEAN          NOT NULL DEFAULT FALSE,
    applied_at         TIMESTAMP,
    actual_salting_id  BIGINT           REFERENCES salting_process(salting_id),
    actual_quality     SMALLINT,
    feedback           rec_feedback_enum NOT NULL DEFAULT 'PENDING',
    feedback_reason    TEXT,
    is_deleted         BOOLEAN          NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (rec_id)
);
CREATE INDEX idx_airec_lot_id      ON salting_ai_recommendation (lot_id);
CREATE INDEX idx_airec_requested   ON salting_ai_recommendation (requested_at);
CREATE INDEX idx_airec_feedback    ON salting_ai_recommendation (feedback);
CREATE INDEX idx_airec_applied     ON salting_ai_recommendation (applied);
COMMENT ON TABLE salting_ai_recommendation IS '염장 AI 추천 결과 - 투입조건 기반 최적 염장조건 추천 및 피드백 루프';
CREATE TRIGGER trg_airec_updated_at BEFORE UPDATE ON salting_ai_recommendation
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();
