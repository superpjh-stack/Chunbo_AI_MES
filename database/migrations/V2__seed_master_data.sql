-- ============================================================
-- 천보수산 AI MES - 기준 마스터 데이터
-- Version : V2
-- Date    : 2026-04-20
-- ============================================================

USE chunbo_mes;

-- 역할 기준 데이터
INSERT INTO role (role_code, role_name, description) VALUES
('ADMIN',   '시스템 관리자', '전체 시스템 설정 및 사용자 관리'),
('MANAGER', '공장장/관리자', '모든 업무 조회 및 승인 권한'),
('WORKER',  '현장 작업자',   '담당 공정 입력 및 조회'),
('QC',      '품질 담당자',   '검수/품질 데이터 입력 및 조회'),
('VIEWER',  '조회 전용',     '조회 전용 (출력 가능)');

-- 원료 마스터 초기 데이터
INSERT INTO raw_material_master
    (material_code, material_name, category, species_name, origin, unit,
     min_grade, storage_method, storage_temp_min, storage_temp_max) VALUES
('RAW-JOG',  '참조기',   'FISH',      'Larimichthys polyactis',    '국내산', 'kg', 'B', 'FROZEN',      -18,  -15),
('RAW-ANG',  '풍천장어', 'FISH',      'Anguilla japonica',          '국내산', 'kg', 'B', 'REFRIGERATED',  0,    5),
('RAW-GG',   '꽃게',     'SHELLFISH', 'Portunus trituberculatus',   '국내산', 'kg', 'B', 'FROZEN',      -18,  -15),
('RAW-SALT', '천일염',   'SALT',      NULL,                         '국내산', 'kg', 'A', 'ROOM_TEMP',     5,   30),
('RAW-RSALT','정제염',   'SALT',      NULL,                         '국내산', 'kg', 'A', 'ROOM_TEMP',     5,   30);

-- 제품 마스터 초기 데이터
INSERT INTO product_master
    (product_code, product_name, category, unit, net_weight_g, pack_count, box_qty,
     salt_ratio_min, salt_ratio_max, shelf_life_days,
     storage_temp_min, storage_temp_max, haccp_ccp_yn) VALUES
('GUL-500G-10',  '굴비 500g 10마리',     'GUL', 'box', 500,  10, 10, 18.0, 22.0, 180, -18, -15, 1),
('GUL-1KG-10',   '굴비 1kg 10마리',      'GUL', 'box', 1000, 10, 10, 18.0, 22.0, 180, -18, -15, 1),
('GUL-BOR-500G', '보리굴비 500g 5마리',  'GUL', 'box', 500,   5,  5, 20.0, 25.0, 365,   0,   5, 1),
('ANG-500G-3',   '장어 500g 3마리',      'ANG', 'box', 500,   3, 10, 15.0, 20.0,  90,   0,   5, 1),
('GG-1KG',       '꽃게 1kg',             'GG',  'kg',  1000,  1, 10,  8.0, 12.0,  30, -18, -15, 1);

-- 설비 마스터 초기 데이터
INSERT INTO equipment_master
    (equipment_code, equipment_name, equipment_type, process_area,
     location, status, inspect_cycle_days) VALUES
('FZ-001', '냉동창고 A',       'FREEZER',         'STORAGE',   '창고동 1F', 'NORMAL', 30),
('FZ-002', '냉동창고 B',       'FREEZER',         'STORAGE',   '창고동 1F', 'NORMAL', 30),
('RF-001', '냉장보관고',        'REFRIGERATOR',    'STORAGE',   '창고동 2F', 'NORMAL', 30),
('ST-001', '염장통 1호',        'SALTING_TANK',    'SALTING',   '가공동 1F', 'NORMAL', 7),
('ST-002', '염장통 2호',        'SALTING_TANK',    'SALTING',   '가공동 1F', 'NORMAL', 7),
('ST-003', '염장통 3호',        'SALTING_TANK',    'SALTING',   '가공동 1F', 'NORMAL', 7),
('WS-001', '세척기 1호',        'WASHING',         'WASHING',   '가공동 2F', 'NORMAL', 14),
('DR-001', '건조기 1호',        'DRYER',           'DRYING',    '건조동 1F', 'NORMAL', 14),
('DR-002', '냉동건조기',        'DRYER',           'DRYING',    '건조동 1F', 'NORMAL', 14),
('MD-001', '금속검출기',        'METAL_DETECTOR',  'PACKAGING', '포장동 1F', 'NORMAL', 1),
('PK-001', '자동포장기 1호',    'PACKAGING',       'PACKAGING', '포장동 1F', 'NORMAL', 7),
('PK-002', '자동포장기 2호',    'PACKAGING',       'PACKAGING', '포장동 1F', 'NORMAL', 7);

-- 관리자 계정 (비밀번호: Admin1234! bcrypt 해시)
INSERT INTO `user`
    (username, password_hash, user_name, employee_no, department, position,
     haccp_trained, is_active) VALUES
('admin', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMaJkDzEFp.6DRbJfWPCEhMuQm',
 '시스템관리자', 'EMP-001', '관리팀', '시스템관리자', 1, 1);

INSERT INTO user_role (user_id, role_id)
SELECT u.user_id, r.role_id
FROM `user` u, role r
WHERE u.username = 'admin' AND r.role_code = 'ADMIN';
