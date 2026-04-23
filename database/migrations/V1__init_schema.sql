-- ============================================================
-- 천보수산 AI MES - 초기 스키마 마이그레이션
-- Version : V1
-- Date    : 2026-04-20
-- MySQL 8.0 / utf8mb4 / KST(+09:00)
-- ============================================================

CREATE DATABASE IF NOT EXISTS chunbo_mes
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE chunbo_mes;

SET FOREIGN_KEY_CHECKS = 0;
SET time_zone = '+09:00';

-- ============================================================
-- 3.1 기준정보 테이블
-- ============================================================

CREATE TABLE IF NOT EXISTS product_master (
    product_id      BIGINT          NOT NULL AUTO_INCREMENT COMMENT '제품ID (PK)',
    product_code    VARCHAR(20)     NOT NULL COMMENT '제품코드 (예: GUL-500G)',
    product_name    VARCHAR(100)    NOT NULL COMMENT '제품명 (예: 굴비 500g 10마리)',
    category        ENUM('GUL','ANG','GG','MIX','OTHER') NOT NULL COMMENT '품목분류',
    unit            VARCHAR(20)     NOT NULL DEFAULT 'kg' COMMENT '기본단위',
    net_weight_g    DECIMAL(10,2)   NOT NULL COMMENT '내용량(g)',
    pack_count      INT             NOT NULL DEFAULT 1 COMMENT '포장 개수(마리/개)',
    box_qty         INT             NOT NULL DEFAULT 10 COMMENT '박스당 수량',
    salt_ratio_min  DECIMAL(5,2)    COMMENT '권장 염도 최솟값(%)',
    salt_ratio_max  DECIMAL(5,2)    COMMENT '권장 염도 최댓값(%)',
    moisture_min    DECIMAL(5,2)    COMMENT '수분 최솟값(%)',
    moisture_max    DECIMAL(5,2)    COMMENT '수분 최댓값(%)',
    shelf_life_days INT             COMMENT '유통기한(일)',
    storage_temp_min DECIMAL(4,1)   COMMENT '보관온도 최솟값(℃)',
    storage_temp_max DECIMAL(4,1)   COMMENT '보관온도 최댓값(℃)',
    haccp_ccp_yn    TINYINT(1)      NOT NULL DEFAULT 0 COMMENT 'CCP 적용 여부',
    description     TEXT            COMMENT '제품 설명',
    is_active       TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '사용여부',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    created_by      BIGINT          COMMENT '생성자ID',
    updated_by      BIGINT          COMMENT '수정자ID',
    PRIMARY KEY (product_id),
    UNIQUE KEY uq_product_code (product_code),
    INDEX idx_category (category),
    INDEX idx_is_active (is_active)
) ENGINE=InnoDB COMMENT='제품 마스터 - 굴비/장어/꽃게 완제품 규격 정의';


CREATE TABLE IF NOT EXISTS raw_material_master (
    material_id     BIGINT          NOT NULL AUTO_INCREMENT COMMENT '원료ID (PK)',
    material_code   VARCHAR(20)     NOT NULL COMMENT '원료코드 (예: RAW-JOG)',
    material_name   VARCHAR(100)    NOT NULL COMMENT '원료명 (예: 참조기)',
    category        ENUM('FISH','SHELLFISH','SALT','ADDITIVE','PACKAGING','OTHER') NOT NULL COMMENT '원료분류',
    species_name    VARCHAR(100)    COMMENT '학명/어종명',
    origin          VARCHAR(100)    COMMENT '원산지',
    unit            VARCHAR(20)     NOT NULL DEFAULT 'kg' COMMENT '단위',
    min_grade       ENUM('A','B','C','D') COMMENT '최저 허용 등급',
    moisture_limit  DECIMAL(5,2)    COMMENT '수분 허용 최댓값(%)',
    bacteria_limit  VARCHAR(50)     COMMENT '세균수 허용기준',
    heavy_metal_yn  TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '중금속 검사 필요여부',
    storage_method  ENUM('FROZEN','REFRIGERATED','ROOM_TEMP','SALTED') NOT NULL DEFAULT 'FROZEN' COMMENT '보관방법',
    storage_temp_min DECIMAL(4,1)   COMMENT '보관 최소온도(℃)',
    storage_temp_max DECIMAL(4,1)   COMMENT '보관 최대온도(℃)',
    is_active       TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '사용여부',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (material_id),
    UNIQUE KEY uq_material_code (material_code),
    INDEX idx_category (category)
) ENGINE=InnoDB COMMENT='원료 수산물 마스터 - 참조기/장어/꽃게 등 원료 규격 정의';


CREATE TABLE IF NOT EXISTS supplier_master (
    supplier_id     BIGINT          NOT NULL AUTO_INCREMENT COMMENT '공급처ID (PK)',
    supplier_code   VARCHAR(20)     NOT NULL COMMENT '공급처코드',
    supplier_name   VARCHAR(100)    NOT NULL COMMENT '공급처명',
    business_no     VARCHAR(20)     COMMENT '사업자등록번호',
    ceo_name        VARCHAR(50)     COMMENT '대표자명',
    contact_person  VARCHAR(50)     COMMENT '담당자명',
    phone           VARCHAR(20)     COMMENT '전화번호',
    mobile          VARCHAR(20)     COMMENT '휴대폰번호',
    email           VARCHAR(100)    COMMENT '이메일',
    address         VARCHAR(255)    COMMENT '주소',
    supply_items    VARCHAR(255)    COMMENT '주요 공급 품목',
    rating          ENUM('A','B','C','D') NOT NULL DEFAULT 'B' COMMENT '거래처 등급',
    payment_terms   VARCHAR(100)    COMMENT '결제 조건',
    haccp_cert_yn   TINYINT(1)      NOT NULL DEFAULT 0 COMMENT 'HACCP 인증 여부',
    haccp_cert_no   VARCHAR(50)     COMMENT 'HACCP 인증번호',
    haccp_expire_dt DATE            COMMENT 'HACCP 인증 만료일',
    memo            TEXT            COMMENT '비고',
    is_active       TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '사용여부',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (supplier_id),
    UNIQUE KEY uq_supplier_code (supplier_code),
    INDEX idx_rating (rating),
    INDEX idx_is_active (is_active)
) ENGINE=InnoDB COMMENT='공급처 마스터 - 원료 수산물 공급 거래처 정보';


CREATE TABLE IF NOT EXISTS customer_master (
    customer_id     BIGINT          NOT NULL AUTO_INCREMENT COMMENT '고객사ID (PK)',
    customer_code   VARCHAR(20)     NOT NULL COMMENT '고객사코드',
    customer_name   VARCHAR(100)    NOT NULL COMMENT '고객사명',
    business_no     VARCHAR(20)     COMMENT '사업자등록번호',
    ceo_name        VARCHAR(50)     COMMENT '대표자명',
    contact_person  VARCHAR(50)     COMMENT '담당자명',
    phone           VARCHAR(20)     COMMENT '전화번호',
    mobile          VARCHAR(20)     COMMENT '휴대폰번호',
    email           VARCHAR(100)    COMMENT '이메일',
    address         VARCHAR(255)    COMMENT '배송지 주소',
    channel         ENUM('DIRECT','ONLINE','WHOLESALE','RETAIL','EXPORT','OTHER') NOT NULL DEFAULT 'DIRECT' COMMENT '판매채널',
    credit_limit    DECIMAL(15,2)   COMMENT '여신 한도',
    payment_terms   VARCHAR(100)    COMMENT '결제 조건',
    memo            TEXT            COMMENT '비고',
    is_active       TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '사용여부',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (customer_id),
    UNIQUE KEY uq_customer_code (customer_code),
    INDEX idx_channel (channel),
    INDEX idx_is_active (is_active)
) ENGINE=InnoDB COMMENT='고객사 마스터 - 완제품 출하 거래처 정보';


CREATE TABLE IF NOT EXISTS equipment_master (
    equipment_id    BIGINT          NOT NULL AUTO_INCREMENT COMMENT '설비ID (PK)',
    equipment_code  VARCHAR(20)     NOT NULL COMMENT '설비코드',
    equipment_name  VARCHAR(100)    NOT NULL COMMENT '설비명',
    equipment_type  ENUM('FREEZER','REFRIGERATOR','SALTING_TANK','WASHING',
                        'DRYER','METAL_DETECTOR','PACKAGING','CONVEYOR','OTHER') NOT NULL COMMENT '설비유형',
    process_area    ENUM('INCOMING','STORAGE','THAWING','SORTING','SALTING',
                        'STRINGING','WASHING','DRYING','PACKAGING','SHIPPING') COMMENT '담당 공정 구역',
    manufacturer    VARCHAR(100)    COMMENT '제조사',
    model_no        VARCHAR(100)    COMMENT '모델번호',
    serial_no       VARCHAR(100)    COMMENT '시리얼번호',
    install_date    DATE            COMMENT '설치일',
    warranty_expire DATE            COMMENT '보증기간 만료일',
    next_inspect_dt DATE            COMMENT '차기 정기점검일',
    inspect_cycle_days INT          COMMENT '점검 주기(일)',
    sensor_id       VARCHAR(50)     COMMENT 'IoT 센서 ID (InfluxDB 연동키)',
    location        VARCHAR(100)    COMMENT '설치 위치',
    status          ENUM('NORMAL','FAULT','MAINTENANCE','IDLE') NOT NULL DEFAULT 'NORMAL' COMMENT '현재 상태',
    memo            TEXT            COMMENT '비고',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (equipment_id),
    UNIQUE KEY uq_equipment_code (equipment_code),
    INDEX idx_equipment_type (equipment_type),
    INDEX idx_status (status),
    INDEX idx_process_area (process_area)
) ENGINE=InnoDB COMMENT='설비 마스터 - 냉동고/염장통/건조기/금속검출기 등 설비 정보';


CREATE TABLE IF NOT EXISTS `user` (
    user_id         BIGINT          NOT NULL AUTO_INCREMENT COMMENT '사용자ID (PK)',
    username        VARCHAR(50)     NOT NULL COMMENT '로그인 아이디',
    password_hash   VARCHAR(255)    NOT NULL COMMENT '비밀번호 해시 (bcrypt)',
    user_name       VARCHAR(50)     NOT NULL COMMENT '성명',
    employee_no     VARCHAR(20)     COMMENT '사원번호',
    department      VARCHAR(50)     COMMENT '부서',
    position        VARCHAR(50)     COMMENT '직책',
    phone           VARCHAR(20)     COMMENT '연락처',
    email           VARCHAR(100)    COMMENT '이메일',
    haccp_trained   TINYINT(1)      NOT NULL DEFAULT 0 COMMENT 'HACCP 교육 이수 여부',
    haccp_train_dt  DATE            COMMENT 'HACCP 교육 이수일',
    last_login_at   DATETIME        COMMENT '최종 로그인 일시',
    login_fail_cnt  INT             NOT NULL DEFAULT 0 COMMENT '로그인 실패 횟수',
    is_locked       TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '계정 잠금 여부',
    is_active       TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '활성 여부',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (user_id),
    UNIQUE KEY uq_username (username),
    INDEX idx_employee_no (employee_no),
    INDEX idx_is_active (is_active)
) ENGINE=InnoDB COMMENT='사용자 마스터 - 시스템 접근 작업자 계정';


CREATE TABLE IF NOT EXISTS role (
    role_id         BIGINT          NOT NULL AUTO_INCREMENT COMMENT '역할ID (PK)',
    role_code       VARCHAR(50)     NOT NULL COMMENT '역할코드 (예: ADMIN, WORKER)',
    role_name       VARCHAR(100)    NOT NULL COMMENT '역할명',
    description     VARCHAR(255)    COMMENT '역할 설명',
    is_active       TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '사용여부',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (role_id),
    UNIQUE KEY uq_role_code (role_code)
) ENGINE=InnoDB COMMENT='역할 마스터 - ADMIN/MANAGER/WORKER/VIEWER 등';


CREATE TABLE IF NOT EXISTS user_role (
    user_role_id    BIGINT          NOT NULL AUTO_INCREMENT COMMENT '매핑ID (PK)',
    user_id         BIGINT          NOT NULL COMMENT '사용자ID (FK)',
    role_id         BIGINT          NOT NULL COMMENT '역할ID (FK)',
    granted_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '권한 부여일시',
    granted_by      BIGINT          COMMENT '권한 부여자ID',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (user_role_id),
    UNIQUE KEY uq_user_role (user_id, role_id),
    FOREIGN KEY (user_id) REFERENCES `user`(user_id),
    FOREIGN KEY (role_id) REFERENCES role(role_id)
) ENGINE=InnoDB COMMENT='사용자-역할 매핑 - 사용자별 권한 관리';


-- ============================================================
-- 3.2 입고검수 테이블
-- ============================================================

CREATE TABLE IF NOT EXISTS lot_master (
    lot_id          BIGINT          NOT NULL AUTO_INCREMENT COMMENT 'LOT ID (PK)',
    lot_no          VARCHAR(30)     NOT NULL COMMENT 'LOT 번호 (CB-YYYYMMDD-GUL-NNN)',
    parent_lot_id   BIGINT          COMMENT '상위 LOT ID (분할 시 원본 LOT)',
    lot_type        ENUM('RAW','WIP','FINISHED') NOT NULL DEFAULT 'RAW' COMMENT 'LOT 유형',
    product_id      BIGINT          COMMENT '제품ID (완제품 LOT인 경우)',
    material_id     BIGINT          COMMENT '원료ID (원료 LOT인 경우)',
    status          ENUM('RECEIVED','IN_STORAGE','IN_PROCESS','THAWING','SORTING',
                        'SALTING','STRINGING','WASHING','DRYING','FREEZING',
                        'PACKAGING','INSPECTING','METAL_DETECT','FINISHED',
                        'IN_STOCK','SHIPPED','QUARANTINE','REJECTED') NOT NULL DEFAULT 'RECEIVED' COMMENT 'LOT 상태',
    origin          VARCHAR(100)    COMMENT '원산지',
    supplier_id     BIGINT          COMMENT '공급처ID',
    incoming_date   DATE            COMMENT '입고일',
    initial_qty     DECIMAL(10,3)   COMMENT '최초 입고 수량',
    current_qty     DECIMAL(10,3)   COMMENT '현재 잔여 수량',
    unit            VARCHAR(10)     NOT NULL DEFAULT 'kg' COMMENT '수량 단위',
    grade           ENUM('A','B','C','D') COMMENT '등급',
    expiry_date     DATE            COMMENT '유통기한',
    manufacture_dt  DATE            COMMENT '제조일자 (완제품)',
    memo            TEXT            COMMENT '비고',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    created_by      BIGINT          COMMENT '생성자ID',
    PRIMARY KEY (lot_id),
    UNIQUE KEY uq_lot_no (lot_no),
    INDEX idx_status (status),
    INDEX idx_lot_type (lot_type),
    INDEX idx_incoming_date (incoming_date),
    INDEX idx_supplier_id (supplier_id),
    INDEX idx_parent_lot_id (parent_lot_id),
    FOREIGN KEY (supplier_id) REFERENCES supplier_master(supplier_id),
    FOREIGN KEY (product_id) REFERENCES product_master(product_id),
    FOREIGN KEY (material_id) REFERENCES raw_material_master(material_id)
) ENGINE=InnoDB COMMENT='LOT 마스터 - 원료~완제품 전 공정 추적의 핵심 테이블';


CREATE TABLE IF NOT EXISTS lot_linkage (
    linkage_id      BIGINT          NOT NULL AUTO_INCREMENT COMMENT '연결ID (PK)',
    source_lot_id   BIGINT          NOT NULL COMMENT '원본 LOT ID',
    target_lot_id   BIGINT          NOT NULL COMMENT '생성 LOT ID',
    link_type       ENUM('SPLIT','MERGE','CONVERT') NOT NULL COMMENT '연결유형(분할/병합/전환)',
    qty_allocated   DECIMAL(10,3)   COMMENT '할당 수량',
    linked_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '연결 일시',
    linked_by       BIGINT          COMMENT '처리자ID',
    memo            TEXT            COMMENT '비고',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (linkage_id),
    INDEX idx_source_lot (source_lot_id),
    INDEX idx_target_lot (target_lot_id),
    FOREIGN KEY (source_lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (target_lot_id) REFERENCES lot_master(lot_id)
) ENGINE=InnoDB COMMENT='LOT 연결 이력 - 분할/병합/전환 다대다 관계 추적';


CREATE TABLE IF NOT EXISTS incoming_plan (
    plan_id         BIGINT          NOT NULL AUTO_INCREMENT COMMENT '입고계획ID (PK)',
    plan_no         VARCHAR(20)     NOT NULL COMMENT '입고계획번호 (ICP-YYYYMMDD-NNN)',
    supplier_id     BIGINT          NOT NULL COMMENT '공급처ID',
    material_id     BIGINT          NOT NULL COMMENT '원료ID',
    planned_date    DATE            NOT NULL COMMENT '계획 입고일',
    planned_qty     DECIMAL(10,3)   NOT NULL COMMENT '계획 수량',
    unit            VARCHAR(10)     NOT NULL DEFAULT 'kg' COMMENT '단위',
    unit_price      DECIMAL(15,2)   COMMENT '단가',
    total_amount    DECIMAL(15,2)   COMMENT '금액',
    status          ENUM('PLANNED','CONFIRMED','RECEIVED','PARTIAL','CANCELLED') NOT NULL DEFAULT 'PLANNED' COMMENT '계획 상태',
    origin          VARCHAR(100)    COMMENT '원산지',
    vessel_name     VARCHAR(100)    COMMENT '어선명/운반차량',
    memo            TEXT            COMMENT '비고',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    created_by      BIGINT          COMMENT '생성자ID',
    PRIMARY KEY (plan_id),
    UNIQUE KEY uq_plan_no (plan_no),
    INDEX idx_planned_date (planned_date),
    INDEX idx_status (status),
    INDEX idx_supplier_id (supplier_id),
    FOREIGN KEY (supplier_id) REFERENCES supplier_master(supplier_id),
    FOREIGN KEY (material_id) REFERENCES raw_material_master(material_id)
) ENGINE=InnoDB COMMENT='입고 계획 - 원료 수산물 입고 예정 정보';


CREATE TABLE IF NOT EXISTS incoming_inspection (
    inspection_id   BIGINT          NOT NULL AUTO_INCREMENT COMMENT '검수ID (PK)',
    inspection_no   VARCHAR(20)     NOT NULL COMMENT '검수번호 (INS-YYYYMMDD-NNN)',
    plan_id         BIGINT          COMMENT '입고계획ID (FK, 계획 없는 긴급입고 가능)',
    lot_id          BIGINT          COMMENT '생성된 LOT ID',
    supplier_id     BIGINT          NOT NULL COMMENT '공급처ID',
    material_id     BIGINT          NOT NULL COMMENT '원료ID',
    inspect_date    DATETIME        NOT NULL COMMENT '검수 일시',
    received_qty    DECIMAL(10,3)   NOT NULL COMMENT '실수령 수량',
    accepted_qty    DECIMAL(10,3)   COMMENT '합격 수량',
    rejected_qty    DECIMAL(10,3)   COMMENT '불합격 수량',
    unit            VARCHAR(10)     NOT NULL DEFAULT 'kg' COMMENT '단위',
    water_temp_c    DECIMAL(5,2)    COMMENT '입고 시 수온(℃)',
    air_temp_c      DECIMAL(5,2)    COMMENT '입고 시 기온(℃)',
    overall_grade   ENUM('A','B','C','D','REJECT') NOT NULL DEFAULT 'B' COMMENT '종합 등급',
    result          ENUM('PASS','FAIL','CONDITIONAL') NOT NULL DEFAULT 'PASS' COMMENT '검수 결과',
    inspector_id    BIGINT          NOT NULL COMMENT '검수자ID',
    photo_path      VARCHAR(500)    COMMENT '검수 사진 경로 (JSON 배열)',
    certificate_no  VARCHAR(100)    COMMENT '원산지 증명서 번호',
    memo            TEXT            COMMENT '특이사항',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (inspection_id),
    UNIQUE KEY uq_inspection_no (inspection_no),
    INDEX idx_inspect_date (inspect_date),
    INDEX idx_result (result),
    INDEX idx_lot_id (lot_id),
    INDEX idx_supplier_id (supplier_id),
    FOREIGN KEY (supplier_id) REFERENCES supplier_master(supplier_id),
    FOREIGN KEY (material_id) REFERENCES raw_material_master(material_id),
    FOREIGN KEY (plan_id) REFERENCES incoming_plan(plan_id),
    FOREIGN KEY (lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (inspector_id) REFERENCES `user`(user_id)
) ENGINE=InnoDB COMMENT='입고 검수 - 원료 수령 시 품질 검사 이력';


CREATE TABLE IF NOT EXISTS incoming_inspection_item (
    item_id         BIGINT          NOT NULL AUTO_INCREMENT COMMENT '검수항목ID (PK)',
    inspection_id   BIGINT          NOT NULL COMMENT '검수ID (FK)',
    item_type       ENUM('APPEARANCE','SMELL','FRESHNESS','WEIGHT','TEMP',
                        'BACTERIA','HEAVY_METAL','MOISTURE','SALT','OTHER') NOT NULL COMMENT '검사 항목 유형',
    item_name       VARCHAR(100)    NOT NULL COMMENT '검사 항목명',
    standard_value  VARCHAR(100)    COMMENT '기준값',
    measured_value  VARCHAR(100)    COMMENT '측정값',
    unit            VARCHAR(20)     COMMENT '단위',
    result          ENUM('PASS','FAIL','N/A') NOT NULL DEFAULT 'PASS' COMMENT '항목별 결과',
    memo            TEXT            COMMENT '비고',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (item_id),
    INDEX idx_inspection_id (inspection_id),
    INDEX idx_item_type (item_type),
    FOREIGN KEY (inspection_id) REFERENCES incoming_inspection(inspection_id)
) ENGINE=InnoDB COMMENT='입고 검수 항목 상세 - 외관/냄새/선도/중량 등 세부 검사 결과';


CREATE TABLE IF NOT EXISTS storage_temperature_log (
    log_id          BIGINT          NOT NULL AUTO_INCREMENT COMMENT '로그ID (PK)',
    equipment_id    BIGINT          NOT NULL COMMENT '설비ID (FK)',
    lot_id          BIGINT          COMMENT '보관 LOT ID (해당 시)',
    measured_at     DATETIME(3)     NOT NULL COMMENT '측정 일시 (밀리초)',
    temperature_c   DECIMAL(6,2)    NOT NULL COMMENT '측정 온도(℃)',
    humidity_pct    DECIMAL(5,2)    COMMENT '습도(%)',
    set_temp_min    DECIMAL(6,2)    COMMENT '설정 최소 온도(℃)',
    set_temp_max    DECIMAL(6,2)    COMMENT '설정 최대 온도(℃)',
    is_alarm        TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '이탈 알람 여부',
    alarm_type      ENUM('HIGH','LOW','SENSOR_ERROR','DOOR_OPEN') COMMENT '알람 유형',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (log_id),
    INDEX idx_measured_at (measured_at),
    INDEX idx_equipment_id (equipment_id),
    INDEX idx_is_alarm (is_alarm),
    INDEX idx_lot_id (lot_id),
    FOREIGN KEY (equipment_id) REFERENCES equipment_master(equipment_id),
    FOREIGN KEY (lot_id) REFERENCES lot_master(lot_id)
) ENGINE=InnoDB COMMENT='보관 온도 로그 - 냉동/냉장 설비 온도 이탈 이력 (InfluxDB 이상건 동기화)';


-- ============================================================
-- 3.3 생산공정 테이블
-- ============================================================

CREATE TABLE IF NOT EXISTS work_order (
    wo_id           BIGINT          NOT NULL AUTO_INCREMENT COMMENT '작업지시ID (PK)',
    wo_no           VARCHAR(20)     NOT NULL COMMENT '작업지시번호 (WO-YYYYMMDD-NNN)',
    wo_type         ENUM('THAWING','SORTING','SALTING','STRINGING',
                        'WASHING','DRYING','FREEZING','PACKAGING') NOT NULL COMMENT '작업 유형',
    lot_id          BIGINT          NOT NULL COMMENT '대상 LOT ID',
    product_id      BIGINT          COMMENT '생산 제품ID',
    planned_qty     DECIMAL(10,3)   NOT NULL COMMENT '계획 수량',
    planned_start   DATETIME        COMMENT '계획 시작 일시',
    planned_end     DATETIME        COMMENT '계획 종료 일시',
    actual_start    DATETIME        COMMENT '실제 시작 일시',
    actual_end      DATETIME        COMMENT '실제 종료 일시',
    actual_qty      DECIMAL(10,3)   COMMENT '실제 생산 수량',
    loss_qty        DECIMAL(10,3)   COMMENT '손실 수량',
    worker_id       BIGINT          COMMENT '담당 작업자ID',
    equipment_id    BIGINT          COMMENT '사용 설비ID',
    status          ENUM('PLANNED','IN_PROGRESS','COMPLETED','PAUSED','CANCELLED') NOT NULL DEFAULT 'PLANNED' COMMENT '작업 상태',
    memo            TEXT            COMMENT '작업 메모',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    created_by      BIGINT          COMMENT '생성자ID',
    PRIMARY KEY (wo_id),
    UNIQUE KEY uq_wo_no (wo_no),
    INDEX idx_wo_type (wo_type),
    INDEX idx_status (status),
    INDEX idx_lot_id (lot_id),
    INDEX idx_planned_start (planned_start),
    FOREIGN KEY (lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (product_id) REFERENCES product_master(product_id),
    FOREIGN KEY (worker_id) REFERENCES `user`(user_id),
    FOREIGN KEY (equipment_id) REFERENCES equipment_master(equipment_id)
) ENGINE=InnoDB COMMENT='작업지시서 - 해동/선별/염장 등 공정별 작업 지시 및 실적';


CREATE TABLE IF NOT EXISTS salting_process (
    salting_id          BIGINT          NOT NULL AUTO_INCREMENT COMMENT '염장공정ID (PK)',
    wo_id               BIGINT          COMMENT '작업지시ID (FK)',
    lot_id              BIGINT          NOT NULL COMMENT 'LOT ID (FK)',
    tank_equipment_id   BIGINT          COMMENT '염장통 설비ID',
    start_dt            DATETIME        NOT NULL COMMENT '염장 시작 일시',
    end_dt              DATETIME        COMMENT '염장 종료 일시',
    duration_hours      DECIMAL(6,2)    COMMENT '염장 시간(시간)',
    fish_weight_kg      DECIMAL(10,3)   NOT NULL COMMENT '투입 어체 중량(kg)',
    salt_weight_kg      DECIMAL(10,3)   NOT NULL COMMENT '사용 소금 중량(kg)',
    salt_ratio_pct      DECIMAL(5,2)    COMMENT '염도비율(%) = salt/fish*100',
    water_temp_c        DECIMAL(5,2)    COMMENT '수온(℃)',
    air_temp_c          DECIMAL(5,2)    COMMENT '기온(℃)',
    humidity_pct        DECIMAL(5,2)    COMMENT '습도(%)',
    season              ENUM('SPRING','SUMMER','AUTUMN','WINTER') COMMENT '계절',
    salt_type           VARCHAR(50)     COMMENT '소금 종류 (천일염/정제염)',
    salt_lot_no         VARCHAR(30)     COMMENT '소금 LOT 번호',
    initial_salt_measure DECIMAL(5,2)  COMMENT '초기 염도 측정값(%)',
    final_salt_measure   DECIMAL(5,2)  COMMENT '최종 염도 측정값(%)',
    moisture_before     DECIMAL(5,2)    COMMENT '염장 전 수분(%)',
    moisture_after      DECIMAL(5,2)    COMMENT '염장 후 수분(%)',
    weight_after_kg     DECIMAL(10,3)   COMMENT '염장 후 중량(kg)',
    weight_loss_pct     DECIMAL(5,2)    COMMENT '중량 감소율(%)',
    quality_score       TINYINT         COMMENT 'AI 품질 예측 점수 (0~100)',
    worker_id           BIGINT          COMMENT '담당 작업자ID',
    result              ENUM('PASS','FAIL','REDO') NOT NULL DEFAULT 'PASS' COMMENT '염장 결과',
    memo                TEXT            COMMENT '특이사항',
    is_deleted          TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (salting_id),
    INDEX idx_lot_id (lot_id),
    INDEX idx_start_dt (start_dt),
    INDEX idx_result (result),
    INDEX idx_wo_id (wo_id),
    INDEX idx_season (season),
    FOREIGN KEY (lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (wo_id) REFERENCES work_order(wo_id),
    FOREIGN KEY (tank_equipment_id) REFERENCES equipment_master(equipment_id),
    FOREIGN KEY (worker_id) REFERENCES `user`(user_id)
) ENGINE=InnoDB COMMENT='염장공정 이력 - AI 염장 최적화 모델 학습의 핵심 데이터. 투입조건/결과 기록';


CREATE TABLE IF NOT EXISTS washing_process (
    washing_id      BIGINT          NOT NULL AUTO_INCREMENT COMMENT '세척공정ID (PK)',
    wo_id           BIGINT          COMMENT '작업지시ID (FK)',
    lot_id          BIGINT          NOT NULL COMMENT 'LOT ID (FK)',
    equipment_id    BIGINT          COMMENT '세척 설비ID',
    start_dt        DATETIME        NOT NULL COMMENT '세척 시작 일시',
    end_dt          DATETIME        COMMENT '세척 종료 일시',
    duration_min    INT             COMMENT '세척 시간(분)',
    water_temp_c    DECIMAL(5,2)    COMMENT '세척수 온도(℃)',
    water_flow_lpm  DECIMAL(8,2)    COMMENT '물 유량(L/min)',
    chlorine_ppm    DECIMAL(6,2)    COMMENT '염소 농도(ppm) - CCP',
    chlorine_ok     TINYINT(1)      COMMENT '염소 농도 기준 충족 여부 (CCP)',
    rinse_count     INT             COMMENT '헹굼 횟수',
    fish_qty_kg     DECIMAL(10,3)   COMMENT '세척 어체 중량(kg)',
    worker_id       BIGINT          COMMENT '담당 작업자ID',
    ccp_compliant   TINYINT(1)      NOT NULL DEFAULT 1 COMMENT 'CCP 전체 준수 여부',
    result          ENUM('PASS','FAIL','REDO') NOT NULL DEFAULT 'PASS' COMMENT '세척 결과',
    memo            TEXT            COMMENT '특이사항',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (washing_id),
    INDEX idx_lot_id (lot_id),
    INDEX idx_start_dt (start_dt),
    INDEX idx_ccp_compliant (ccp_compliant),
    FOREIGN KEY (lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (wo_id) REFERENCES work_order(wo_id),
    FOREIGN KEY (equipment_id) REFERENCES equipment_master(equipment_id),
    FOREIGN KEY (worker_id) REFERENCES `user`(user_id)
) ENGINE=InnoDB COMMENT='세척공정 이력 - CCP 염소 농도 등 HACCP 핵심 관리점 기록';


-- ============================================================
-- 3.4 품질관리 테이블
-- ============================================================

CREATE TABLE IF NOT EXISTS metal_detection_log (
    detect_id           BIGINT          NOT NULL AUTO_INCREMENT COMMENT '금속검출ID (PK)',
    lot_id              BIGINT          NOT NULL COMMENT 'LOT ID (FK)',
    equipment_id        BIGINT          NOT NULL COMMENT '금속검출기 설비ID',
    inspect_dt          DATETIME        NOT NULL COMMENT '검사 일시',
    product_id          BIGINT          COMMENT '제품ID',
    inspected_qty       INT             NOT NULL COMMENT '검사 개수',
    passed_qty          INT             NOT NULL COMMENT '합격 개수',
    rejected_qty        INT             NOT NULL DEFAULT 0 COMMENT '불합격(금속 검출) 개수',
    fe_sensitivity_mm   DECIMAL(4,2)    COMMENT 'Fe 감도(mm)',
    sus_sensitivity_mm  DECIMAL(4,2)    COMMENT 'SUS 감도(mm)',
    test_piece_yn       TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '테스트 피스 확인 여부',
    test_piece_time     DATETIME        COMMENT '테스트 피스 확인 일시',
    belt_speed_mpm      DECIMAL(6,2)    COMMENT '벨트 속도(m/min)',
    worker_id           BIGINT          COMMENT '담당 작업자ID',
    result              ENUM('PASS','FAIL','PARTIAL') NOT NULL DEFAULT 'PASS' COMMENT '검사 결과',
    reject_action       VARCHAR(255)    COMMENT '불합격 처리 내역',
    memo                TEXT            COMMENT '특이사항',
    is_deleted          TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (detect_id),
    INDEX idx_lot_id (lot_id),
    INDEX idx_inspect_dt (inspect_dt),
    INDEX idx_result (result),
    FOREIGN KEY (lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (equipment_id) REFERENCES equipment_master(equipment_id),
    FOREIGN KEY (worker_id) REFERENCES `user`(user_id)
) ENGINE=InnoDB COMMENT='금속검출 이력 - CCP 전수 검사 결과. HACCP 필수 기록';


CREATE TABLE IF NOT EXISTS packaging_result (
    pkg_id          BIGINT          NOT NULL AUTO_INCREMENT COMMENT '포장실적ID (PK)',
    pkg_no          VARCHAR(20)     NOT NULL COMMENT '포장실적번호 (PKG-YYYYMMDD-NNN)',
    wo_id           BIGINT          COMMENT '작업지시ID (FK)',
    source_lot_id   BIGINT          NOT NULL COMMENT '원료 LOT ID',
    finished_lot_id BIGINT          COMMENT '완제품 LOT ID (포장 완료 후 신규 LOT)',
    product_id      BIGINT          NOT NULL COMMENT '제품ID',
    equipment_id    BIGINT          COMMENT '포장기 설비ID',
    pkg_start_dt    DATETIME        NOT NULL COMMENT '포장 시작 일시',
    pkg_end_dt      DATETIME        COMMENT '포장 종료 일시',
    planned_qty     INT             COMMENT '계획 포장 수량',
    actual_qty      INT             COMMENT '실제 포장 수량',
    defect_qty      INT             NOT NULL DEFAULT 0 COMMENT '불량 수량',
    seal_temp_c     DECIMAL(6,2)    COMMENT '실링 온도(℃)',
    seal_pressure   DECIMAL(6,2)    COMMENT '실링 압력(kgf/cm²)',
    vacuum_kpa      DECIMAL(6,2)    COMMENT '진공도(kPa)',
    label_checked   TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '라벨 확인 여부',
    expiry_date     DATE            COMMENT '표시 유통기한',
    manufacture_dt  DATE            COMMENT '표시 제조일자',
    worker_id       BIGINT          COMMENT '담당 작업자ID',
    result          ENUM('PASS','FAIL','PARTIAL') NOT NULL DEFAULT 'PASS' COMMENT '포장 결과',
    memo            TEXT            COMMENT '특이사항',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (pkg_id),
    UNIQUE KEY uq_pkg_no (pkg_no),
    INDEX idx_source_lot_id (source_lot_id),
    INDEX idx_finished_lot_id (finished_lot_id),
    INDEX idx_pkg_start_dt (pkg_start_dt),
    INDEX idx_product_id (product_id),
    FOREIGN KEY (source_lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (finished_lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (product_id) REFERENCES product_master(product_id),
    FOREIGN KEY (equipment_id) REFERENCES equipment_master(equipment_id),
    FOREIGN KEY (worker_id) REFERENCES `user`(user_id)
) ENGINE=InnoDB COMMENT='포장 실적 - 열성형 포장기 포장 이력 및 라벨링 기록';


-- ============================================================
-- 3.5 재고/출하 테이블
-- ============================================================

CREATE TABLE IF NOT EXISTS inventory (
    inventory_id    BIGINT          NOT NULL AUTO_INCREMENT COMMENT '재고ID (PK)',
    lot_id          BIGINT          NOT NULL COMMENT 'LOT ID (FK)',
    inv_type        ENUM('RAW','WIP','FINISHED') NOT NULL COMMENT '재고 유형',
    product_id      BIGINT          COMMENT '제품ID (완제품)',
    material_id     BIGINT          COMMENT '원료ID (원료)',
    location_code   VARCHAR(50)     COMMENT '보관 위치 코드 (창고-구역-선반)',
    quantity        DECIMAL(10,3)   NOT NULL COMMENT '현재 재고 수량',
    unit            VARCHAR(10)     NOT NULL DEFAULT 'kg' COMMENT '단위',
    reserved_qty    DECIMAL(10,3)   NOT NULL DEFAULT 0 COMMENT '출하 예약 수량',
    available_qty   DECIMAL(10,3)   AS (quantity - reserved_qty) VIRTUAL COMMENT '가용 재고 수량',
    avg_unit_cost   DECIMAL(15,4)   COMMENT '평균 단가 (이동평균)',
    total_cost      DECIMAL(15,2)   COMMENT '재고 금액',
    expiry_date     DATE            COMMENT '유통기한',
    last_move_dt    DATETIME        COMMENT '최종 이동 일시',
    status          ENUM('NORMAL','RESERVED','HOLD','EXPIRED') NOT NULL DEFAULT 'NORMAL' COMMENT '재고 상태',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (inventory_id),
    UNIQUE KEY uq_lot_location (lot_id, location_code),
    INDEX idx_inv_type (inv_type),
    INDEX idx_status (status),
    INDEX idx_expiry_date (expiry_date),
    INDEX idx_product_id (product_id),
    FOREIGN KEY (lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (product_id) REFERENCES product_master(product_id),
    FOREIGN KEY (material_id) REFERENCES raw_material_master(material_id)
) ENGINE=InnoDB COMMENT='재고 현황 - LOT별 원료/완제품 실시간 재고 수량 및 위치';


CREATE TABLE IF NOT EXISTS inventory_transaction (
    tx_id           BIGINT          NOT NULL AUTO_INCREMENT COMMENT '트랜잭션ID (PK)',
    tx_no           VARCHAR(20)     NOT NULL COMMENT '이동번호 (ITX-YYYYMMDD-NNN)',
    lot_id          BIGINT          NOT NULL COMMENT 'LOT ID (FK)',
    tx_type         ENUM('IN','OUT','ADJUST','MOVE','RESERVE','RELEASE','EXPIRED') NOT NULL COMMENT '이동 유형',
    ref_type        VARCHAR(50)     COMMENT '참조 문서 유형 (INCOMING/SHIPMENT/WO/ADJUST)',
    ref_id          BIGINT          COMMENT '참조 문서 ID',
    from_location   VARCHAR(50)     COMMENT '출발 위치',
    to_location     VARCHAR(50)     COMMENT '도착 위치',
    qty_before      DECIMAL(10,3)   COMMENT '이동 전 수량',
    qty_change      DECIMAL(10,3)   NOT NULL COMMENT '변동 수량 (IN: +, OUT: -)',
    qty_after       DECIMAL(10,3)   COMMENT '이동 후 수량',
    unit            VARCHAR(10)     NOT NULL DEFAULT 'kg' COMMENT '단위',
    unit_cost       DECIMAL(15,4)   COMMENT '단가',
    reason          VARCHAR(255)    COMMENT '이동 사유',
    worker_id       BIGINT          COMMENT '처리자ID',
    tx_dt           DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '이동 일시',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (tx_id),
    UNIQUE KEY uq_tx_no (tx_no),
    INDEX idx_lot_id (lot_id),
    INDEX idx_tx_type (tx_type),
    INDEX idx_tx_dt (tx_dt),
    INDEX idx_ref_type_id (ref_type, ref_id),
    FOREIGN KEY (lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (worker_id) REFERENCES `user`(user_id)
) ENGINE=InnoDB COMMENT='재고 이동 이력 - 입고/출고/이동/조정 전 이력 관리 (감사 추적)';


CREATE TABLE IF NOT EXISTS shipment_plan (
    ship_plan_id    BIGINT          NOT NULL AUTO_INCREMENT COMMENT '출하계획ID (PK)',
    plan_no         VARCHAR(20)     NOT NULL COMMENT '출하계획번호 (SHP-YYYYMMDD-NNN)',
    customer_id     BIGINT          NOT NULL COMMENT '고객사ID (FK)',
    product_id      BIGINT          NOT NULL COMMENT '제품ID (FK)',
    planned_date    DATE            NOT NULL COMMENT '출하 예정일',
    planned_qty     INT             NOT NULL COMMENT '계획 수량',
    unit_price      DECIMAL(15,2)   COMMENT '출하 단가',
    total_amount    DECIMAL(15,2)   COMMENT '출하 금액',
    delivery_addr   VARCHAR(255)    COMMENT '배송지 주소',
    vehicle_no      VARCHAR(20)     COMMENT '차량 번호',
    driver_name     VARCHAR(50)     COMMENT '기사 이름',
    delivery_temp   ENUM('FROZEN','REFRIGERATED','ROOM_TEMP') COMMENT '배송 온도 조건',
    status          ENUM('PLANNED','CONFIRMED','PICKING','SHIPPED','DELIVERED','CANCELLED') NOT NULL DEFAULT 'PLANNED' COMMENT '상태',
    memo            TEXT            COMMENT '비고',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    created_by      BIGINT          COMMENT '생성자ID',
    PRIMARY KEY (ship_plan_id),
    UNIQUE KEY uq_plan_no (plan_no),
    INDEX idx_planned_date (planned_date),
    INDEX idx_status (status),
    INDEX idx_customer_id (customer_id),
    FOREIGN KEY (customer_id) REFERENCES customer_master(customer_id),
    FOREIGN KEY (product_id) REFERENCES product_master(product_id)
) ENGINE=InnoDB COMMENT='출하 계획 - 고객별 납기 일정 및 출하 예정 정보';


CREATE TABLE IF NOT EXISTS shipment_result (
    ship_result_id  BIGINT          NOT NULL AUTO_INCREMENT COMMENT '출하실적ID (PK)',
    result_no       VARCHAR(20)     NOT NULL COMMENT '출하실적번호 (SHR-YYYYMMDD-NNN)',
    ship_plan_id    BIGINT          COMMENT '출하계획ID (FK)',
    customer_id     BIGINT          NOT NULL COMMENT '고객사ID (FK)',
    lot_id          BIGINT          NOT NULL COMMENT '출하 LOT ID',
    product_id      BIGINT          NOT NULL COMMENT '제품ID',
    shipped_at      DATETIME        NOT NULL COMMENT '출하 일시',
    shipped_qty     INT             NOT NULL COMMENT '출하 수량',
    unit_price      DECIMAL(15,2)   COMMENT '출하 단가',
    total_amount    DECIMAL(15,2)   COMMENT '출하 금액',
    delivery_addr   VARCHAR(255)    COMMENT '배송지 주소',
    vehicle_no      VARCHAR(20)     COMMENT '차량 번호',
    driver_name     VARCHAR(50)     COMMENT '기사 이름',
    delivery_started DATETIME       COMMENT '배송 출발 일시',
    delivery_arrived DATETIME       COMMENT '배송 도착 일시',
    delivery_temp_c DECIMAL(5,2)    COMMENT '배송 중 측정 온도(℃)',
    invoice_no      VARCHAR(50)     COMMENT '거래명세서 번호',
    worker_id       BIGINT          COMMENT '출하 담당자ID',
    memo            TEXT            COMMENT '비고',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (ship_result_id),
    UNIQUE KEY uq_result_no (result_no),
    INDEX idx_shipped_at (shipped_at),
    INDEX idx_customer_id (customer_id),
    INDEX idx_lot_id (lot_id),
    INDEX idx_product_id (product_id),
    FOREIGN KEY (customer_id) REFERENCES customer_master(customer_id),
    FOREIGN KEY (lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (product_id) REFERENCES product_master(product_id),
    FOREIGN KEY (ship_plan_id) REFERENCES shipment_plan(ship_plan_id),
    FOREIGN KEY (worker_id) REFERENCES `user`(user_id)
) ENGINE=InnoDB COMMENT='출하 실적 - 실제 출하 완료 이력 및 배송 추적 정보';


-- ============================================================
-- 3.6 설비관리 테이블
-- ============================================================

CREATE TABLE IF NOT EXISTS equipment_inspection (
    ei_id           BIGINT          NOT NULL AUTO_INCREMENT COMMENT '점검ID (PK)',
    equipment_id    BIGINT          NOT NULL COMMENT '설비ID (FK)',
    inspect_type    ENUM('DAILY','WEEKLY','MONTHLY','ANNUAL','SPECIAL') NOT NULL COMMENT '점검 유형',
    inspect_dt      DATETIME        NOT NULL COMMENT '점검 일시',
    inspector_id    BIGINT          NOT NULL COMMENT '점검자ID',
    checklist       JSON            COMMENT '점검 체크리스트 (JSON 배열)',
    result          ENUM('NORMAL','MINOR_ISSUE','MAJOR_ISSUE','FAILED') NOT NULL COMMENT '점검 결과',
    action_taken    TEXT            COMMENT '조치 내용',
    next_inspect_dt DATE            COMMENT '차기 점검 예정일',
    photo_path      VARCHAR(500)    COMMENT '점검 사진 경로',
    memo            TEXT            COMMENT '비고',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (ei_id),
    INDEX idx_equipment_id (equipment_id),
    INDEX idx_inspect_dt (inspect_dt),
    INDEX idx_result (result),
    FOREIGN KEY (equipment_id) REFERENCES equipment_master(equipment_id),
    FOREIGN KEY (inspector_id) REFERENCES `user`(user_id)
) ENGINE=InnoDB COMMENT='설비 점검 이력 - 일상/정기/특별 점검 결과 및 조치 기록';


CREATE TABLE IF NOT EXISTS equipment_fault (
    fault_id        BIGINT          NOT NULL AUTO_INCREMENT COMMENT '고장ID (PK)',
    equipment_id    BIGINT          NOT NULL COMMENT '설비ID (FK)',
    fault_type      ENUM('MECHANICAL','ELECTRICAL','SENSOR','SOFTWARE','OTHER') NOT NULL COMMENT '고장 유형',
    fault_dt        DATETIME        NOT NULL COMMENT '고장 발생 일시',
    detected_by     BIGINT          COMMENT '최초 발견자ID',
    symptom         TEXT            NOT NULL COMMENT '증상/현상 설명',
    cause           TEXT            COMMENT '고장 원인',
    severity        ENUM('CRITICAL','HIGH','MEDIUM','LOW') NOT NULL DEFAULT 'MEDIUM' COMMENT '심각도',
    repair_start_dt DATETIME        COMMENT '수리 시작 일시',
    repair_end_dt   DATETIME        COMMENT '수리 완료 일시',
    downtime_min    INT             COMMENT '가동 중단 시간(분)',
    repair_action   TEXT            COMMENT '수리 내용',
    repaired_by     VARCHAR(100)    COMMENT '수리자 (내부/외주)',
    repair_cost     DECIMAL(15,2)   COMMENT '수리 비용',
    parts_replaced  VARCHAR(500)    COMMENT '교체 부품',
    status          ENUM('OPEN','IN_REPAIR','RESOLVED','CLOSED') NOT NULL DEFAULT 'OPEN' COMMENT '고장 상태',
    memo            TEXT            COMMENT '비고',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (fault_id),
    INDEX idx_equipment_id (equipment_id),
    INDEX idx_fault_dt (fault_dt),
    INDEX idx_severity (severity),
    INDEX idx_status (status),
    FOREIGN KEY (equipment_id) REFERENCES equipment_master(equipment_id),
    FOREIGN KEY (detected_by) REFERENCES `user`(user_id)
) ENGINE=InnoDB COMMENT='설비 고장 이력 - 고장 발생~수리 완료까지 이력 및 원인 분석';


-- ============================================================
-- 3.7 시스템/사용자 테이블
-- ============================================================

CREATE TABLE IF NOT EXISTS system_log (
    log_id          BIGINT          NOT NULL AUTO_INCREMENT COMMENT '로그ID (PK)',
    user_id         BIGINT          COMMENT '사용자ID (비로그인 이벤트 시 NULL)',
    log_type        ENUM('LOGIN','LOGOUT','CREATE','UPDATE','DELETE','VIEW',
                        'EXPORT','IMPORT','SYSTEM','ERROR','ALARM') NOT NULL COMMENT '로그 유형',
    module          VARCHAR(50)     COMMENT '모듈명 (INCOMING/SALTING/SHIPMENT 등)',
    action          VARCHAR(100)    NOT NULL COMMENT '수행 액션 설명',
    target_table    VARCHAR(100)    COMMENT '대상 테이블',
    target_id       BIGINT          COMMENT '대상 레코드 ID',
    old_value       JSON            COMMENT '변경 전 값 (UPDATE/DELETE 시)',
    new_value       JSON            COMMENT '변경 후 값 (CREATE/UPDATE 시)',
    ip_address      VARCHAR(45)     COMMENT '클라이언트 IP',
    user_agent      VARCHAR(500)    COMMENT 'User-Agent',
    result          ENUM('SUCCESS','FAIL','ERROR') NOT NULL DEFAULT 'SUCCESS' COMMENT '처리 결과',
    error_msg       TEXT            COMMENT '오류 메시지',
    log_dt          DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '로그 일시',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (log_id),
    INDEX idx_user_id (user_id),
    INDEX idx_log_type (log_type),
    INDEX idx_log_dt (log_dt),
    INDEX idx_module (module),
    INDEX idx_target (target_table, target_id)
) ENGINE=InnoDB COMMENT='시스템 로그 - 모든 사용자 행위 및 시스템 이벤트 감사 추적';


CREATE TABLE IF NOT EXISTS alert_log (
    alert_id        BIGINT          NOT NULL AUTO_INCREMENT COMMENT '알람ID (PK)',
    alert_type      ENUM('TEMP_HIGH','TEMP_LOW','TEMP_SENSOR_ERR','CCP_FAIL',
                        'METAL_DETECT','LOT_EXPIRE','STOCK_LOW','EQUIPMENT_FAULT',
                        'SHIPMENT_DELAY','AI_RECOMMEND','OTHER') NOT NULL COMMENT '알람 유형',
    severity        ENUM('CRITICAL','HIGH','MEDIUM','LOW','INFO') NOT NULL DEFAULT 'MEDIUM' COMMENT '심각도',
    module          VARCHAR(50)     COMMENT '발생 모듈',
    ref_table       VARCHAR(100)    COMMENT '연관 테이블',
    ref_id          BIGINT          COMMENT '연관 레코드 ID',
    lot_id          BIGINT          COMMENT '연관 LOT ID',
    equipment_id    BIGINT          COMMENT '연관 설비ID',
    title           VARCHAR(200)    NOT NULL COMMENT '알람 제목',
    message         TEXT            NOT NULL COMMENT '알람 내용',
    occurred_at     DATETIME(3)     NOT NULL COMMENT '알람 발생 일시',
    acknowledged_at DATETIME        COMMENT '확인 일시',
    acknowledged_by BIGINT          COMMENT '확인자ID',
    resolved_at     DATETIME        COMMENT '해소 일시',
    resolved_by     BIGINT          COMMENT '해소 처리자ID',
    resolve_action  TEXT            COMMENT '해소 조치 내용',
    status          ENUM('ACTIVE','ACKNOWLEDGED','RESOLVED','IGNORED') NOT NULL DEFAULT 'ACTIVE' COMMENT '알람 상태',
    notify_channels VARCHAR(200)    COMMENT '통지 채널 (JSON: SMS/EMAIL/KAKAO)',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (alert_id),
    INDEX idx_alert_type (alert_type),
    INDEX idx_severity (severity),
    INDEX idx_status (status),
    INDEX idx_occurred_at (occurred_at),
    INDEX idx_lot_id (lot_id),
    FOREIGN KEY (lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (equipment_id) REFERENCES equipment_master(equipment_id),
    FOREIGN KEY (acknowledged_by) REFERENCES `user`(user_id)
) ENGINE=InnoDB COMMENT='알림/알람 이력 - 온도이탈/CCP위반/금속검출 등 모든 알람 관리';


-- ============================================================
-- 3.8 KPI/AI 테이블
-- ============================================================

CREATE TABLE IF NOT EXISTS kpi_daily (
    kpi_id                  BIGINT          NOT NULL AUTO_INCREMENT COMMENT 'KPI ID (PK)',
    kpi_date                DATE            NOT NULL COMMENT 'KPI 집계 날짜',
    category                ENUM('GUL','ANG','GG','MIX','ALL') NOT NULL DEFAULT 'ALL' COMMENT '품목 구분',
    production_plan_kg      DECIMAL(12,3)   COMMENT '계획 생산량(kg)',
    production_actual_kg    DECIMAL(12,3)   COMMENT '실제 생산량(kg)',
    production_rate_pct     DECIMAL(5,2)    COMMENT '생산 달성률(%)',
    incoming_inspect_cnt    INT             COMMENT '입고 검수 건수',
    incoming_pass_cnt       INT             COMMENT '입고 합격 건수',
    incoming_pass_rate      DECIMAL(5,2)    COMMENT '입고 합격률(%)',
    ccp_total_cnt           INT             COMMENT 'CCP 총 관리 건수',
    ccp_comply_cnt          INT             COMMENT 'CCP 준수 건수',
    ccp_comply_rate         DECIMAL(5,2)    COMMENT 'CCP 준수율(%)',
    metal_inspect_cnt       INT             COMMENT '금속검출 검사 수량',
    metal_detect_cnt        INT             COMMENT '금속검출 발견 건수',
    metal_detect_rate       DECIMAL(7,4)    COMMENT '금속검출률(ppm)',
    temp_alarm_cnt          INT             COMMENT '온도 이탈 알람 건수',
    temp_alarm_resolve_min  DECIMAL(8,2)    COMMENT '평균 알람 해소 시간(분)',
    equipment_fault_cnt     INT             COMMENT '설비 고장 건수',
    equipment_downtime_min  INT             COMMENT '총 가동 중단 시간(분)',
    equipment_availability  DECIMAL(5,2)    COMMENT '설비 가동률(%)',
    shipment_plan_cnt       INT             COMMENT '출하 계획 건수',
    shipment_actual_cnt     INT             COMMENT '출하 실적 건수',
    shipment_ontime_rate    DECIMAL(5,2)    COMMENT '납기 준수율(%)',
    shipment_amount         DECIMAL(15,2)   COMMENT '출하 금액',
    raw_stock_kg            DECIMAL(12,3)   COMMENT '원료 재고량(kg)',
    finished_stock_qty      INT             COMMENT '완제품 재고량(개)',
    calculated_at           DATETIME        COMMENT '집계 완료 일시',
    is_deleted              TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at              DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at              DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (kpi_id),
    UNIQUE KEY uq_kpi_date_category (kpi_date, category),
    INDEX idx_kpi_date (kpi_date)
) ENGINE=InnoDB COMMENT='일별 KPI 집계 - 생산/품질/설비/출하 핵심 지표 일일 배치 집계';


CREATE TABLE IF NOT EXISTS ai_query_log (
    query_id        BIGINT          NOT NULL AUTO_INCREMENT COMMENT '질의ID (PK)',
    session_id      VARCHAR(100)    NOT NULL COMMENT '세션 ID',
    user_id         BIGINT          COMMENT '질의 사용자ID',
    query_text      TEXT            NOT NULL COMMENT '사용자 질의 원문',
    query_lang      VARCHAR(10)     NOT NULL DEFAULT 'ko' COMMENT '질의 언어 (ko/en)',
    intent          VARCHAR(100)    COMMENT 'AI가 분류한 의도 (LOT_TRACE/QUALITY/KPI 등)',
    context_lots    JSON            COMMENT '질의 맥락 LOT ID 목록',
    rag_sources     JSON            COMMENT 'RAG 참조 문서 목록',
    sql_generated   TEXT            COMMENT 'AI가 생성한 SQL (Text2SQL)',
    response_text   TEXT            COMMENT 'AI 응답 원문',
    response_tokens INT             COMMENT '응답 토큰 수',
    latency_ms      INT             COMMENT '응답 지연 시간(ms)',
    model_name      VARCHAR(100)    COMMENT '사용 AI 모델명',
    feedback        ENUM('HELPFUL','NOT_HELPFUL','INCORRECT','NO_FEEDBACK') DEFAULT 'NO_FEEDBACK' COMMENT '사용자 피드백',
    queried_at      DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '질의 일시',
    is_deleted      TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (query_id),
    INDEX idx_user_id (user_id),
    INDEX idx_session_id (session_id),
    INDEX idx_queried_at (queried_at),
    INDEX idx_intent (intent),
    FOREIGN KEY (user_id) REFERENCES `user`(user_id)
) ENGINE=InnoDB COMMENT='AI Agent 질의 이력 - RAG 기반 현장 질의응답 로그 및 성능 추적';


CREATE TABLE IF NOT EXISTS salting_ai_recommendation (
    rec_id              BIGINT          NOT NULL AUTO_INCREMENT COMMENT '추천ID (PK)',
    lot_id              BIGINT          NOT NULL COMMENT '대상 LOT ID',
    requested_by        BIGINT          COMMENT '요청 작업자ID',
    requested_at        DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '추천 요청 일시',
    fish_weight_kg      DECIMAL(10,3)   COMMENT '투입 어체 중량(kg)',
    current_temp_c      DECIMAL(5,2)    COMMENT '현재 기온(℃)',
    current_humidity    DECIMAL(5,2)    COMMENT '현재 습도(%)',
    season              ENUM('SPRING','SUMMER','AUTUMN','WINTER') COMMENT '계절',
    fish_grade          ENUM('A','B','C','D') COMMENT '어체 등급',
    target_product_id   BIGINT          COMMENT '목표 완제품ID',
    rec_salt_ratio_pct  DECIMAL(5,2)    COMMENT '추천 염도비율(%)',
    rec_duration_hours  DECIMAL(6,2)    COMMENT '추천 염장시간(시간)',
    rec_salt_weight_kg  DECIMAL(10,3)   COMMENT '추천 소금 중량(kg)',
    rec_water_temp_c    DECIMAL(5,2)    COMMENT '추천 수온(℃)',
    confidence_score    DECIMAL(5,4)    COMMENT '예측 신뢰도 (0~1)',
    predicted_quality   TINYINT         COMMENT '예측 품질 점수 (0~100)',
    model_version       VARCHAR(50)     COMMENT 'AI 모델 버전',
    similar_lot_refs    JSON            COMMENT '참조한 유사 염장 이력 LOT 목록',
    rec_reason          TEXT            COMMENT 'AI 추천 근거 설명',
    applied             TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '추천 적용 여부',
    applied_at          DATETIME        COMMENT '적용 일시',
    actual_salting_id   BIGINT          COMMENT '실제 염장공정 ID',
    actual_quality      TINYINT         COMMENT '실제 품질 점수 (사후 평가)',
    feedback            ENUM('ACCEPTED','MODIFIED','REJECTED','PENDING') NOT NULL DEFAULT 'PENDING' COMMENT '작업자 피드백',
    feedback_reason     TEXT            COMMENT '피드백 사유',
    is_deleted          TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '삭제여부',
    created_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일시',
    updated_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
    PRIMARY KEY (rec_id),
    INDEX idx_lot_id (lot_id),
    INDEX idx_requested_at (requested_at),
    INDEX idx_feedback (feedback),
    INDEX idx_applied (applied),
    FOREIGN KEY (lot_id) REFERENCES lot_master(lot_id),
    FOREIGN KEY (requested_by) REFERENCES `user`(user_id),
    FOREIGN KEY (target_product_id) REFERENCES product_master(product_id),
    FOREIGN KEY (actual_salting_id) REFERENCES salting_process(salting_id)
) ENGINE=InnoDB COMMENT='염장 AI 추천 결과 - 투입조건 기반 최적 염장조건 추천 및 피드백 루프';


SET FOREIGN_KEY_CHECKS = 1;
