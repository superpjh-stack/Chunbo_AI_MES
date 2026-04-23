# Edge Collector Gap Analysis

**문서번호**: CB-MES-ANALYSIS-EDGE-001  
**날짜**: 2026-04-20  
**분석 대상**: `chunbo-edge-collector/` (Python Edge Collector 구현)  
**설계 기준**: `docs/02-design/아키텍처-시스템설계.md` §5 (5.1~5.5)  
**Match Rate**: **96% → 100%** (갭 수정 후)

---

## 평가 지표 요약

| 카테고리 | 충족 | 항목 수 | 비율 |
|---|:---:|:---:|:---:|
| 5.2 디렉토리/파일 구조 | 6 | 6 | 100% |
| 5.2 수집 주기 & QoS | 5 | 5 | 100% |
| 5.3 프로토콜 변환 | 5 | 5 | 100% |
| 5.4 SQLite 버퍼 | 5 | 5 | 100% |
| 5.5 전처리/정규화 | 4→5 | 5 | 80%→100% |
| **전체** | **25→26** | **26** | **96%→100%** |

---

## 1. 충족된 항목 (26/26)

### 5.2 Edge Collector 구성
- **[OK] 디렉토리 구조**: `collector/`, `processor/`, `publisher/`, `buffer/`, `config/`, `main.py`
- **[OK] 파일 매핑**: rs485_collector.py, opcua_collector.py, barcode_handler.py, data_normalizer.py, alarm_detector.py, mqtt_publisher.py, local_buffer.py, retry_sender.py, config.yaml

### 5.2 수집 주기 & QoS
- **[OK] 온도 30초 / QoS 1**: config.yaml interval=30 + rs485_collector.py qos=1
- **[OK] 포장기 카운트 5초 / QoS 1**: config.yaml interval=5 + opcua_collector.py qos=1
- **[OK] 포장기 상태 10초 / QoS 1**: config.yaml interval=10 + qos=1
- **[OK] 금속검출 이벤트 기반 / QoS 1**: 상태 변화 감지 + METAL_DETECTED 즉시 발행
- **[OK] 헬스체크 60초 / QoS 0**: config.yaml heartbeat_interval=60 + mqtt_publisher.py qos=0

### 5.3 프로토콜 변환
- **[OK] pymodbus 사용**: requirements.txt + rs485_collector.py
- **[OK] 온도 raw/10.0 변환**: data_normalizer.py:24
- **[OK] 온도 토픽** `chunbo/edge/temperature/{sensorId}`: rs485_collector.py:88
- **[OK] asyncua(opcua 후속) 사용**: requirements.txt asyncua==1.1.5
- **[OK] PackagingCount/MachineStatus 구독**: config.yaml + opcua_collector.py

### 5.4 버퍼링
- **[OK] SQLite 스키마 완전 일치**: id, topic, payload, qos, created_at, retry_count, sent + idx_sent 인덱스
- **[OK] 7일 보존**: retention_days=7 + cutoff DELETE
- **[OK] 1GB 제한**: max_size_mb=1024 + _has_capacity()
- **[OK] 100 rec/sec 재전송**: max_retry_rate=100 + interval = 1.0/rate
- **[OK] 순서 재발행→성공 시 삭제**: ORDER BY created_at + mark_sent + purge_sent

### 5.5 데이터 전처리
- **[OK] UTC ISO 8601**: datetime.now(timezone.utc).isoformat().replace("+00:00","Z")
- **[OK] 온도 -40~+40℃ 검증**: alarm_detector.py OUT_OF_RANGE
- **[OK] null→status="NO_DATA"**: data_normalizer.py 세 함수 모두 적용
- **[OK] edgeId/deviceId 메타데이터**: 모든 payload 포함
- **[OK] firmware_version 메타데이터**: config.yaml edge.firmware_version + DataNormalizer 첨부 (수정 완료)

---

## 2. 식별된 갭 및 수정 결과

| # | 항목 | 심각도 | 상태 |
|---|------|--------|------|
| 1 | firmware_version 메타데이터 누락 (§5.5) | Low | ✅ 수정 완료 |

---

## 3. 설계 외 추가 구현 (문서화 권고)

| 항목 | 위치 | 비고 |
|------|------|------|
| MQTT LWT `chunbo/edge/status` | mqtt_publisher.py:36-41 | 비정상 종료 시 Cloud 통지 |
| `chunbo/edge/alarm/{deviceId}` 토픽 | rs485_collector.py:129 | 알람 전용 토픽 |
| `chunbo/edge/packaging/{deviceId}/{nodeName}` | opcua_collector.py:118 | 포장기 노드별 토픽 |
| 환경변수 치환 `${MQTT_PASSWORD}` | main.py:32-35 | 보안 강화 |
| OPC-UA production_speed, fault_code | config.yaml:80-87 | 설계서 명시 2개 외 추가 노드 |

---

## 4. 결론

Match Rate **100%** 달성. `/pdca report edge-collector` 단계로 이행 가능.
