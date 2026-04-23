# 천보수산 AI MES - DB 마이그레이션

## 마이그레이션 파일

| 파일 | 설명 |
|------|------|
| `V1__init_schema.sql` | 전체 테이블 DDL (20개 테이블) |
| `V2__seed_master_data.sql` | 기준 데이터 (역할/원료/제품/설비/관리자) |

## 실행 방법

### 방법 1: MySQL CLI (권장)

```bash
mysql -u root -p < database/migrations/V1__init_schema.sql
mysql -u root -p < database/migrations/V2__seed_master_data.sql
```

### 방법 2: MySQL Workbench
파일을 순서대로 열고 번개 아이콘(Execute) 클릭

### 방법 3: Docker 환경

```bash
docker exec -i chunbo_mysql mysql -uroot -proot123 < database/migrations/V1__init_schema.sql
docker exec -i chunbo_mysql mysql -uroot -proot123 < database/migrations/V2__seed_master_data.sql
```

## 생성 테이블 목록 (20개)

### 기준정보 (7)
- `product_master` — 완제품 규격
- `raw_material_master` — 원료 수산물
- `supplier_master` — 공급처
- `customer_master` — 고객사
- `equipment_master` — 설비
- `user` — 작업자 계정
- `role` / `user_role` — 역할/권한

### 입고검수 (5)
- `lot_master` — LOT 추적 핵심 테이블
- `lot_linkage` — LOT 분할/병합 이력
- `incoming_plan` — 입고 계획
- `incoming_inspection` — 입고 검수
- `incoming_inspection_item` — 검수 항목 상세
- `storage_temperature_log` — 냉동/냉장 온도 이력

### 생산공정 (3)
- `work_order` — 작업지시서
- `salting_process` — 염장공정 (AI 학습 핵심)
- `washing_process` — 세척공정 (CCP)

### 품질관리 (2)
- `metal_detection_log` — 금속검출 (CCP)
- `packaging_result` — 포장 실적

### 재고/출하 (4)
- `inventory` — 재고 현황
- `inventory_transaction` — 재고 이동 이력
- `shipment_plan` — 출하 계획
- `shipment_result` — 출하 실적

### 설비관리 (2)
- `equipment_inspection` — 설비 점검 이력
- `equipment_fault` — 설비 고장 이력

### 시스템/AI (4)
- `system_log` — 감사 추적 로그
- `alert_log` — 알람 이력
- `kpi_daily` — 일별 KPI 집계
- `ai_query_log` — AI Agent 질의 이력
- `salting_ai_recommendation` — 염장 AI 추천
