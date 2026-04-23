# 천보수산 AI MES REST API 설계서

**문서번호**: CB-MES-API-001  
**버전**: v1.0  
**작성일**: 2026-04-20  
**상태**: 초안

---

## 목차

1. [API 기본 설계 원칙](#1-api-기본-설계-원칙)
2. [인증/인가 API](#2-인증인가-api)
3. [기준정보 API](#3-기준정보-api)
4. [입고검수 API](#4-입고검수-api)
5. [보관/온도 API](#5-보관온도-api)
6. [염장공정 API](#6-염장공정-api)
7. [세척공정 API](#7-세척공정-api)
8. [금속검출 API](#8-금속검출-api)
9. [포장 API](#9-포장-api)
10. [재고 API](#10-재고-api)
11. [출하 API](#11-출하-api)
12. [AI Agent API](#12-ai-agent-api)
13. [대시보드 API](#13-대시보드-api)
14. [알림 API](#14-알림-api)
15. [설비관리 API](#15-설비관리-api)
16. [시스템관리 API](#16-시스템관리-api)
17. [WebSocket 이벤트 설계](#17-websocket-이벤트-설계)
18. [파일 업로드 API 설계](#18-파일-업로드-api-설계)
19. [에러 코드 정의](#19-에러-코드-정의)
20. [API 보안 설계](#20-api-보안-설계)

---

## 1. API 기본 설계 원칙

### 1.1 버저닝 전략

```
기본 URL: /api/v1/
형식: URI Path Versioning
예시: https://mes.chunbo.co.kr/api/v1/incoming/inspections
```

- 주요 버전(v1, v2)은 Breaking Change 발생 시에만 증가
- 하위 호환성 유지 기간: 구버전 6개월 지원 후 Deprecation
- 버전 Deprecation 시 `Deprecation: true` 응답 헤더 포함

### 1.2 인증/인가 방식

```
Authorization: Bearer <AccessToken>
```

| 토큰 종류 | 유효기간 | 저장 위치 |
|---|---|---|
| Access Token (JWT) | 1시간 | 메모리 (클라이언트) |
| Refresh Token (JWT) | 7일 | HttpOnly Cookie |

**JWT Payload 구조:**
```json
{
  "sub": "user_id_uuid",
  "email": "worker01@chunbo.co.kr",
  "role": "WORKER",
  "plant": "CHUNBO_MAIN",
  "iat": 1745123456,
  "exp": 1745127056
}
```

**역할(Role) 계층:**
```
ADMIN > MANAGER > SUPERVISOR > WORKER
EXECUTIVE (별도 읽기 전용 권한)
```

### 1.3 페이징 표준

**Request Query Parameters:**
```
?page=1&limit=20&sortBy=createdAt&sortOrder=desc
```

| 파라미터 | 타입 | 기본값 | 설명 |
|---|---|---|---|
| page | integer | 1 | 페이지 번호 (1-based) |
| limit | integer | 20 | 페이지당 항목 수 (최대 100) |
| sortBy | string | createdAt | 정렬 기준 필드 |
| sortOrder | string | desc | asc \| desc |

**Response 구조:**
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8,
    "hasNext": true,
    "hasPrev": false
  }
}
```

### 1.4 필터링/정렬 파라미터 표준

```
?status=ACTIVE&dateFrom=2026-04-01&dateTo=2026-04-20&keyword=고등어
```

| 파라미터 | 형식 | 예시 |
|---|---|---|
| dateFrom | YYYY-MM-DD | 2026-04-01 |
| dateTo | YYYY-MM-DD | 2026-04-20 |
| keyword | string | 고등어 |
| status | string | ACTIVE, INACTIVE |
| ids | string (comma) | id1,id2,id3 |

### 1.5 표준 응답 구조

**성공 응답:**
```json
{
  "success": true,
  "data": {},
  "message": "처리되었습니다.",
  "timestamp": "2026-04-20T10:30:00.000Z"
}
```

**에러 응답:**
```json
{
  "success": false,
  "error": {
    "code": "INCOMING_001",
    "message": "입고 계획을 찾을 수 없습니다.",
    "detail": "planId: plan_abc123 does not exist",
    "timestamp": "2026-04-20T10:30:00.000Z",
    "requestId": "req_xyz789"
  }
}
```

### 1.6 날짜 형식

| 상황 | 형식 | 예시 |
|---|---|---|
| Query 파라미터 | YYYY-MM-DD | 2026-04-20 |
| Request Body / Response | ISO 8601 UTC | 2026-04-20T10:30:00.000Z |
| 날짜+시간 표시용 | KST 변환 후 표시 | 2026-04-20 19:30:00 |

---

## 2. 인증/인가 API

### POST /api/v1/auth/login

로그인 (Access Token + Refresh Token 발급)

**권한**: Public

**Request Body:**
```json
{
  "email": "manager01@chunbo.co.kr",
  "password": "P@ssw0rd!23"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "tokenType": "Bearer",
    "expiresIn": 3600,
    "user": {
      "id": "usr_a1b2c3d4",
      "email": "manager01@chunbo.co.kr",
      "name": "김공장",
      "role": "MANAGER",
      "plant": "CHUNBO_MAIN"
    }
  },
  "message": "로그인 성공"
}
```

**Set-Cookie Header (서버 자동 설정):**
```
Set-Cookie: refreshToken=eyJ...; HttpOnly; Secure; SameSite=Strict; Max-Age=604800; Path=/api/v1/auth/refresh
```

**Response 401:**
```json
{
  "success": false,
  "error": {
    "code": "AUTH_001",
    "message": "이메일 또는 비밀번호가 올바르지 않습니다."
  }
}
```

---

### POST /api/v1/auth/refresh

Access Token 갱신

**권한**: 유효한 Refresh Token (HttpOnly Cookie)

**Request**: Cookie에서 refreshToken 자동 전송 (Body 없음)

**Response 200:**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "tokenType": "Bearer",
    "expiresIn": 3600
  }
}
```

**Response 401:**
```json
{
  "success": false,
  "error": {
    "code": "AUTH_003",
    "message": "Refresh Token이 만료되었습니다. 다시 로그인해주세요."
  }
}
```

---

### POST /api/v1/auth/logout

로그아웃 (Refresh Token 무효화)

**권한**: 로그인된 모든 역할

**Request**: Authorization Header + Cookie

**Response 200:**
```json
{
  "success": true,
  "message": "로그아웃 되었습니다."
}
```

---

## 3. 기준정보 API

### 3.1 제품 (Products)

#### GET /api/v1/master/products

제품 목록 조회

**권한**: ADMIN, MANAGER, SUPERVISOR

**Query Parameters:**
```
?page=1&limit=20&keyword=굴비&status=ACTIVE&category=PROCESSED
```

| 파라미터 | 타입 | 설명 |
|---|---|---|
| keyword | string | 제품명 검색 |
| status | string | ACTIVE \| INACTIVE |
| category | string | RAW \| PROCESSED \| PACKED |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "prod_001",
      "code": "PRD-GUL-001",
      "name": "참굴비 대 500g",
      "category": "PROCESSED",
      "unit": "팩",
      "shelfLifeDays": 180,
      "storageTemp": { "min": -18, "max": -15 },
      "saltingStandard": {
        "saltConcentration": 20,
        "duration": 72
      },
      "status": "ACTIVE",
      "createdAt": "2026-01-15T09:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1, "limit": 20, "total": 45, "totalPages": 3, "hasNext": true, "hasPrev": false
  }
}
```

---

#### POST /api/v1/master/products

제품 등록

**권한**: ADMIN, MANAGER

**Request Body:**
```json
{
  "code": "PRD-EEL-001",
  "name": "장어 양념구이 300g",
  "category": "PROCESSED",
  "unit": "팩",
  "shelfLifeDays": 90,
  "storageTemp": { "min": -18, "max": -15 },
  "saltingStandard": {
    "saltConcentration": 15,
    "duration": 48
  }
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "prod_002",
    "code": "PRD-EEL-001",
    "name": "장어 양념구이 300g",
    "createdAt": "2026-04-20T10:00:00.000Z"
  },
  "message": "제품이 등록되었습니다."
}
```

---

#### PUT /api/v1/master/products/:id

제품 수정

**권한**: ADMIN, MANAGER

**Path Parameters:** `id` — 제품 ID

**Request Body:** (변경할 필드만 포함)
```json
{
  "shelfLifeDays": 120,
  "storageTemp": { "min": -20, "max": -15 }
}
```

**Response 200:**
```json
{
  "success": true,
  "data": { "id": "prod_002", "updatedAt": "2026-04-20T11:00:00.000Z" },
  "message": "제품 정보가 수정되었습니다."
}
```

---

#### DELETE /api/v1/master/products/:id

제품 비활성화 (소프트 삭제)

**권한**: ADMIN

**Response 200:**
```json
{
  "success": true,
  "message": "제품이 비활성화되었습니다."
}
```

---

### 3.2 원료 (Raw Materials)

#### GET /api/v1/master/raw-materials

**권한**: ADMIN, MANAGER, SUPERVISOR

**Query Parameters:** `?keyword=굴비&origin=전남영광&status=ACTIVE`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "rm_001",
      "code": "RM-GUL-001",
      "name": "참조기 (굴비용)",
      "origin": "전남 영광",
      "unit": "kg",
      "storageType": "FROZEN",
      "storageTemp": { "min": -18, "max": -15 },
      "allergen": ["어류"],
      "status": "ACTIVE"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 12, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

#### POST /api/v1/master/raw-materials

**권한**: ADMIN, MANAGER

**Request Body:**
```json
{
  "code": "RM-CRAB-001",
  "name": "꽃게",
  "origin": "서해",
  "unit": "kg",
  "storageType": "CHILLED",
  "storageTemp": { "min": 0, "max": 4 },
  "allergen": ["갑각류"]
}
```

**Response 201:** `{ "success": true, "data": { "id": "rm_002", ... } }`

#### PUT /api/v1/master/raw-materials/:id

**권한**: ADMIN, MANAGER

#### DELETE /api/v1/master/raw-materials/:id

**권한**: ADMIN

---

### 3.3 공급업체 (Suppliers)

#### GET /api/v1/master/suppliers

**권한**: ADMIN, MANAGER

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "sup_001",
      "code": "SUP-001",
      "name": "영광수산",
      "bizNo": "123-45-67890",
      "contactName": "이영광",
      "contactPhone": "061-123-4567",
      "address": "전남 영광군",
      "rawMaterials": ["RM-GUL-001"],
      "gradeHistory": { "avg": 4.2, "lastGrade": "A" },
      "status": "ACTIVE"
    }
  ]
}
```

#### POST /api/v1/master/suppliers

**Request Body:**
```json
{
  "code": "SUP-002",
  "name": "서해수산",
  "bizNo": "234-56-78901",
  "contactName": "박서해",
  "contactPhone": "032-234-5678",
  "address": "인천 연수구",
  "rawMaterials": ["RM-CRAB-001"]
}
```

#### PUT /api/v1/master/suppliers/:id  
#### DELETE /api/v1/master/suppliers/:id

---

### 3.4 거래처 (Customers)

#### GET /api/v1/master/customers

**권한**: ADMIN, MANAGER

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "cust_001",
      "code": "CUST-001",
      "name": "롯데마트 영등포점",
      "type": "RETAILER",
      "contactName": "최구매",
      "contactPhone": "02-1234-5678",
      "deliveryAddress": "서울 영등포구",
      "paymentTerms": "월말결제",
      "status": "ACTIVE"
    }
  ]
}
```

#### POST /api/v1/master/customers  
#### PUT /api/v1/master/customers/:id  
#### DELETE /api/v1/master/customers/:id

---

### 3.5 설비 기준정보 (Equipment Master)

#### GET /api/v1/master/equipment

**권한**: ADMIN, MANAGER, SUPERVISOR

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "eq_001",
      "code": "EQ-PKG-001",
      "name": "포장기 #1",
      "type": "PACKAGING",
      "manufacturer": "㈜대한기계",
      "model": "DH-PKG-3000",
      "installDate": "2024-03-01",
      "inspectionCycleDays": 30,
      "location": "포장실",
      "status": "ACTIVE"
    }
  ]
}
```

#### POST /api/v1/master/equipment  
#### PUT /api/v1/master/equipment/:id  
#### DELETE /api/v1/master/equipment/:id

---

### 3.6 공정 기준 (Process Standards)

#### GET /api/v1/master/process-standards

**권한**: ADMIN, MANAGER, SUPERVISOR

**Query Parameters:** `?processType=SALTING&productId=prod_001`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "ps_001",
      "processType": "SALTING",
      "productId": "prod_001",
      "productName": "참굴비 대 500g",
      "parameters": {
        "saltConcentration": { "min": 18, "target": 20, "max": 22, "unit": "%" },
        "temperature": { "min": 2, "target": 4, "max": 6, "unit": "°C" },
        "duration": { "min": 68, "target": 72, "max": 76, "unit": "시간" }
      },
      "ccpPoints": ["염도", "온도"],
      "version": "v2.1",
      "effectiveDate": "2026-01-01",
      "status": "ACTIVE"
    }
  ]
}
```

#### POST /api/v1/master/process-standards  
#### PUT /api/v1/master/process-standards/:id  
#### DELETE /api/v1/master/process-standards/:id

---

## 4. 입고검수 API

### POST /api/v1/incoming/plans

입고 계획 등록

**권한**: ADMIN, MANAGER, SUPERVISOR

**Request Body:**
```json
{
  "rawMaterialId": "rm_001",
  "supplierId": "sup_001",
  "plannedDate": "2026-04-21",
  "plannedQty": 500,
  "unit": "kg",
  "vehicleNo": "전남12가3456",
  "memo": "영광 직송 참조기 1차"
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "plan_001",
    "planNo": "INC-20260421-001",
    "rawMaterialId": "rm_001",
    "rawMaterialName": "참조기 (굴비용)",
    "supplierId": "sup_001",
    "supplierName": "영광수산",
    "plannedDate": "2026-04-21",
    "plannedQty": 500,
    "unit": "kg",
    "status": "PLANNED",
    "createdAt": "2026-04-20T10:00:00.000Z"
  },
  "message": "입고 계획이 등록되었습니다."
}
```

---

### GET /api/v1/incoming/plans

입고 계획 목록 조회

**권한**: ADMIN, MANAGER, SUPERVISOR

**Query Parameters:**
```
?page=1&limit=20&dateFrom=2026-04-01&dateTo=2026-04-30&status=PLANNED&supplierId=sup_001
```

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "plan_001",
      "planNo": "INC-20260421-001",
      "rawMaterialName": "참조기 (굴비용)",
      "supplierName": "영광수산",
      "plannedDate": "2026-04-21",
      "plannedQty": 500,
      "unit": "kg",
      "status": "PLANNED"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 8, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

---

### POST /api/v1/incoming/plans/:planId/start

입고 시작 (계획 → 진행중 상태 전환)

**권한**: SUPERVISOR, MANAGER, ADMIN

**Path Parameters:** `planId`

**Request Body:**
```json
{
  "actualArrivalTime": "2026-04-21T09:15:00.000Z",
  "driverName": "홍길동",
  "vehicleNo": "전남12가3456"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "planId": "plan_001",
    "status": "IN_PROGRESS",
    "startedAt": "2026-04-21T09:15:00.000Z",
    "inspectionId": "insp_001"
  },
  "message": "입고가 시작되었습니다."
}
```

---

### POST /api/v1/incoming/inspections

검수 데이터 등록

**권한**: SUPERVISOR, WORKER, MANAGER, ADMIN

**Request Body:**
```json
{
  "planId": "plan_001",
  "inspectorId": "usr_supervisor01",
  "actualQty": 498,
  "unit": "kg",
  "temperature": -16.5,
  "appearance": "GOOD",
  "odor": "NORMAL",
  "packaging": "INTACT",
  "freshness": 4,
  "pesticide": "PASS",
  "microbial": "PENDING",
  "memo": "일부 박스 외관 경미한 손상, 내용물 이상 없음"
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "insp_001",
    "inspectionNo": "INSP-20260421-001",
    "planId": "plan_001",
    "status": "INSPECTING",
    "overallResult": "PENDING",
    "createdAt": "2026-04-21T09:30:00.000Z"
  }
}
```

---

### POST /api/v1/incoming/inspections/:id/photos

검수 사진 업로드 (S3 Presigned URL 방식)

**권한**: SUPERVISOR, WORKER, MANAGER, ADMIN

**Path Parameters:** `id` — 검수 ID

**Request Body:**
```json
{
  "files": [
    { "fileName": "photo1.jpg", "contentType": "image/jpeg", "fileSize": 2048576 },
    { "fileName": "photo2.jpg", "contentType": "image/jpeg", "fileSize": 1536000 }
  ]
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "uploadUrls": [
      {
        "fileName": "photo1.jpg",
        "uploadUrl": "https://chunbo-mes.s3.ap-northeast-2.amazonaws.com/incoming/insp_001/photo1.jpg?X-Amz-Signature=...",
        "fileKey": "incoming/insp_001/photo1.jpg",
        "expiresIn": 300
      },
      {
        "fileName": "photo2.jpg",
        "uploadUrl": "https://chunbo-mes.s3.ap-northeast-2.amazonaws.com/incoming/insp_001/photo2.jpg?X-Amz-Signature=...",
        "fileKey": "incoming/insp_001/photo2.jpg",
        "expiresIn": 300
      }
    ]
  },
  "message": "업로드 URL이 생성되었습니다. 5분 이내에 업로드하세요."
}
```

**비고**: 클라이언트는 반환된 `uploadUrl`로 직접 PUT 요청하여 S3에 업로드 후, `/api/v1/incoming/inspections/:id/photos/confirm` 호출로 완료 처리

---

### POST /api/v1/incoming/inspections/:id/complete

검수 완료 및 LOT 자동 생성

**권한**: SUPERVISOR, MANAGER, ADMIN

**Path Parameters:** `id`

**Request Body:**
```json
{
  "overallResult": "PASS",
  "acceptedQty": 498,
  "rejectedQty": 0,
  "storageLocation": "냉동창고 A-3",
  "storageTemp": -17.0,
  "notes": "품질 양호, 전량 입고 처리"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "inspectionId": "insp_001",
    "status": "COMPLETED",
    "overallResult": "PASS",
    "lot": {
      "id": "lot_001",
      "lotNo": "LOT-20260421-GUL-001",
      "rawMaterialId": "rm_001",
      "rawMaterialName": "참조기 (굴비용)",
      "supplierId": "sup_001",
      "supplierName": "영광수산",
      "qty": 498,
      "unit": "kg",
      "receivedDate": "2026-04-21",
      "expiryDate": "2027-04-21",
      "storageLocation": "냉동창고 A-3",
      "status": "STORED",
      "qrCode": "https://mes.chunbo.co.kr/lots/lot_001",
      "createdAt": "2026-04-21T10:00:00.000Z"
    }
  },
  "message": "검수가 완료되었습니다. LOT이 자동 생성되었습니다."
}
```

---

### GET /api/v1/incoming/lots

LOT 목록 조회

**권한**: ADMIN, MANAGER, SUPERVISOR

**Query Parameters:**
```
?page=1&limit=20&dateFrom=2026-04-01&dateTo=2026-04-30&status=STORED&rawMaterialId=rm_001
```

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "lot_001",
      "lotNo": "LOT-20260421-GUL-001",
      "rawMaterialName": "참조기 (굴비용)",
      "supplierName": "영광수산",
      "qty": 498,
      "remainQty": 350,
      "unit": "kg",
      "receivedDate": "2026-04-21",
      "expiryDate": "2027-04-21",
      "storageLocation": "냉동창고 A-3",
      "status": "IN_USE"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 23, "totalPages": 2, "hasNext": true, "hasPrev": false }
}
```

---

### GET /api/v1/incoming/lots/:lotId/trace

LOT 전체 이력 추적 (Traceability)

**권한**: ADMIN, MANAGER, SUPERVISOR, EXECUTIVE

**Path Parameters:** `lotId`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "lot": {
      "id": "lot_001",
      "lotNo": "LOT-20260421-GUL-001",
      "rawMaterialName": "참조기 (굴비용)",
      "supplierName": "영광수산",
      "receivedDate": "2026-04-21",
      "qty": 498,
      "unit": "kg"
    },
    "trace": [
      {
        "step": 1,
        "process": "INCOMING",
        "timestamp": "2026-04-21T09:30:00.000Z",
        "operator": "김검수",
        "result": "PASS",
        "detail": "검수 완료 498kg 입고"
      },
      {
        "step": 2,
        "process": "SALTING",
        "timestamp": "2026-04-22T08:00:00.000Z",
        "operator": "이염장",
        "result": "COMPLETED",
        "detail": "염장 72시간, 염도 20%, 온도 4°C"
      },
      {
        "step": 3,
        "process": "WASHING",
        "timestamp": "2026-04-25T08:30:00.000Z",
        "operator": "박세척",
        "result": "COMPLETED",
        "detail": "세척 완료, CCP 적합"
      },
      {
        "step": 4,
        "process": "METAL_DETECTION",
        "timestamp": "2026-04-25T14:00:00.000Z",
        "operator": "자동검출기",
        "result": "PASS",
        "detail": "전수검사 498건 중 불합격 0건"
      },
      {
        "step": 5,
        "process": "PACKAGING",
        "timestamp": "2026-04-25T15:00:00.000Z",
        "operator": "포장기 #1",
        "result": "COMPLETED",
        "detail": "996팩 포장 완료 (500g/팩)"
      }
    ],
    "finishedGoods": [
      {
        "id": "fg_001",
        "productName": "참굴비 대 500g",
        "qty": 996,
        "unit": "팩",
        "shipments": [
          { "shipmentNo": "SHP-20260426-001", "customer": "롯데마트 영등포점", "qty": 200 }
        ]
      }
    ]
  }
}
```

---

### GET /api/v1/incoming/lots/:lotId

LOT 단건 상세 조회

**권한**: ADMIN, MANAGER, SUPERVISOR

**Path Parameters:** `lotId`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "lot_001",
    "lotNo": "CB-20260421-GUL-001",
    "lotType": "RAW",
    "status": "IN_STORAGE",
    "rawMaterialName": "참조기 (굴비용)",
    "rawMaterialCode": "RM-GUL-001",
    "supplierName": "영광수산",
    "qty": 498,
    "remainQty": 350,
    "unit": "kg",
    "receivedDate": "2026-04-21",
    "expiryDate": "2027-04-21",
    "grade": "A",
    "origin": null,
    "storageLocation": "냉동창고 A-3",
    "memo": null
  }
}
```

---

## 5. 보관/온도 API

### GET /api/v1/storage/temperature/current

현재 온도 조회 (Redis 캐시, 30초 TTL)

**권한**: 모든 역할

**Query Parameters:** `?location=냉동창고A&zone=A-1`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "zones": [
      {
        "zoneId": "zone_FA1",
        "name": "냉동창고 A구역",
        "type": "FROZEN",
        "sensors": [
          {
            "sensorId": "TEMP-FA-001",
            "name": "냉동창고 A-1 온도계",
            "currentTemp": -17.3,
            "unit": "°C",
            "standard": { "min": -20, "max": -15 },
            "status": "NORMAL",
            "lastUpdated": "2026-04-20T10:29:30.000Z"
          },
          {
            "sensorId": "TEMP-FA-002",
            "name": "냉동창고 A-2 온도계",
            "currentTemp": -14.1,
            "unit": "°C",
            "standard": { "min": -20, "max": -15 },
            "status": "WARNING",
            "lastUpdated": "2026-04-20T10:29:30.000Z"
          }
        ]
      },
      {
        "zoneId": "zone_SALT",
        "name": "염장실",
        "type": "CHILLED",
        "sensors": [
          {
            "sensorId": "TEMP-SLT-001",
            "name": "염장실 온도계",
            "currentTemp": 4.2,
            "unit": "°C",
            "standard": { "min": 2, "max": 6 },
            "status": "NORMAL",
            "lastUpdated": "2026-04-20T10:29:30.000Z"
          }
        ]
      }
    ],
    "summary": {
      "totalSensors": 8,
      "normal": 7,
      "warning": 1,
      "alarm": 0
    },
    "cachedAt": "2026-04-20T10:29:30.000Z"
  }
}
```

---

### GET /api/v1/storage/temperature/history

온도 이력 조회 (InfluxDB)

**권한**: ADMIN, MANAGER, SUPERVISOR, EXECUTIVE

**Query Parameters:**
```
?sensorId=TEMP-FA-001&dateFrom=2026-04-20T00:00:00Z&dateTo=2026-04-20T23:59:59Z&interval=5m
```

| 파라미터 | 설명 |
|---|---|
| sensorId | 센서 ID (필수) |
| dateFrom | 조회 시작 (ISO 8601) |
| dateTo | 조회 종료 (ISO 8601) |
| interval | 집계 간격: 1m, 5m, 15m, 1h |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "sensorId": "TEMP-FA-001",
    "sensorName": "냉동창고 A-1 온도계",
    "interval": "5m",
    "points": [
      { "timestamp": "2026-04-20T00:00:00.000Z", "avg": -17.2, "min": -17.5, "max": -16.9 },
      { "timestamp": "2026-04-20T00:05:00.000Z", "avg": -17.1, "min": -17.4, "max": -16.8 }
    ],
    "stats": {
      "avgTemp": -17.2,
      "minTemp": -18.1,
      "maxTemp": -14.1,
      "deviationCount": 2,
      "totalPoints": 288
    }
  }
}
```

---

### GET /api/v1/storage/alerts

온도 이탈 알림 목록

**권한**: ADMIN, MANAGER, SUPERVISOR

**Query Parameters:** `?status=OPEN&severity=WARNING&dateFrom=2026-04-01`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "alert_001",
      "sensorId": "TEMP-FA-002",
      "sensorName": "냉동창고 A-2 온도계",
      "type": "TEMP_HIGH",
      "severity": "WARNING",
      "triggeredTemp": -14.1,
      "standard": { "min": -20, "max": -15 },
      "triggeredAt": "2026-04-20T10:25:00.000Z",
      "duration": 270,
      "status": "OPEN",
      "assignedTo": "김공장",
      "action": null
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 3, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

---

## 6. 염장공정 API

### POST /api/v1/salting/start

염장 시작

**권한**: SUPERVISOR, WORKER, MANAGER, ADMIN

**Request Body:**
```json
{
  "lotId": "lot_001",
  "productId": "prod_001",
  "processStandardId": "ps_001",
  "targetQty": 300,
  "unit": "kg",
  "tankId": "TANK-001",
  "operatorId": "usr_worker01",
  "actualParameters": {
    "saltConcentration": 20.2,
    "temperature": 4.1
  },
  "plannedEndTime": "2026-04-25T08:00:00.000Z"
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "salt_001",
    "saltingNo": "SLT-20260422-001",
    "lotId": "lot_001",
    "lotNo": "LOT-20260421-GUL-001",
    "productName": "참굴비 대 500g",
    "targetQty": 300,
    "unit": "kg",
    "tankId": "TANK-001",
    "startTime": "2026-04-22T08:00:00.000Z",
    "plannedEndTime": "2026-04-25T08:00:00.000Z",
    "status": "IN_PROGRESS",
    "actualParameters": {
      "saltConcentration": 20.2,
      "temperature": 4.1
    }
  },
  "message": "염장 공정이 시작되었습니다."
}
```

---

### PUT /api/v1/salting/:id/complete

염장 완료

**권한**: SUPERVISOR, MANAGER, ADMIN

**Path Parameters:** `id`

**Request Body:**
```json
{
  "endTime": "2026-04-25T08:30:00.000Z",
  "finalQty": 298,
  "unit": "kg",
  "finalParameters": {
    "saltConcentration": 19.8,
    "temperature": 4.0
  },
  "qualityResult": "PASS",
  "notes": "염도 기준 내 완료, 약 2kg 공정 손실"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "salt_001",
    "status": "COMPLETED",
    "duration": 4230,
    "finalQty": 298,
    "qualityResult": "PASS",
    "completedAt": "2026-04-25T08:30:00.000Z"
  },
  "message": "염장 공정이 완료되었습니다."
}
```

---

### GET /api/v1/salting/history

염장 이력 조회

**권한**: ADMIN, MANAGER, SUPERVISOR

**Query Parameters:** `?page=1&limit=20&dateFrom=2026-04-01&status=COMPLETED&lotId=lot_001`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "salt_001",
      "saltingNo": "SLT-20260422-001",
      "lotNo": "LOT-20260421-GUL-001",
      "productName": "참굴비 대 500g",
      "targetQty": 300,
      "finalQty": 298,
      "unit": "kg",
      "startTime": "2026-04-22T08:00:00.000Z",
      "endTime": "2026-04-25T08:30:00.000Z",
      "duration": 4230,
      "saltConcentration": 19.8,
      "temperature": 4.0,
      "qualityResult": "PASS",
      "status": "COMPLETED"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 15, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

---

### POST /api/v1/salting/ai-recommend

AI 염장 조건 추천 요청

**권한**: SUPERVISOR, MANAGER, ADMIN

**Request Body:**
```json
{
  "rawMaterialId": "rm_001",
  "rawMaterialName": "참조기 (굴비용)",
  "qty": 300,
  "unit": "kg",
  "freshness": 4,
  "initialTemp": -16.5,
  "targetProduct": "prod_001",
  "season": "SPRING",
  "humidity": 65
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "recommendation": {
      "saltConcentration": { "value": 20.5, "unit": "%", "confidence": 0.92 },
      "temperature": { "value": 4.0, "unit": "°C", "confidence": 0.95 },
      "duration": { "value": 70, "unit": "시간", "confidence": 0.88 }
    },
    "basis": "최근 12개월 동일 원료 염장 이력 47건 분석 기반",
    "similarCases": [
      { "saltingNo": "SLT-20260115-003", "similarity": 0.94, "result": "PASS" },
      { "saltingNo": "SLT-20260203-001", "similarity": 0.91, "result": "PASS" }
    ],
    "warnings": ["봄철 온도 변동으로 온도 모니터링 강화 권장"],
    "generatedAt": "2026-04-20T10:30:00.000Z"
  }
}
```

**비고**: Python FastAPI AI 서버로 프록시 처리

---

## 7. 세척공정 API

### POST /api/v1/washing/start

세척 시작

**권한**: SUPERVISOR, WORKER, MANAGER, ADMIN

**Request Body:**
```json
{
  "saltingId": "salt_001",
  "lotId": "lot_001",
  "inputQty": 298,
  "unit": "kg",
  "operatorId": "usr_worker02",
  "waterTemp": 12.5,
  "washingMethod": "FLOW_WATER"
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "wash_001",
    "washingNo": "WSH-20260425-001",
    "saltingId": "salt_001",
    "lotNo": "LOT-20260421-GUL-001",
    "inputQty": 298,
    "unit": "kg",
    "startTime": "2026-04-25T08:30:00.000Z",
    "status": "IN_PROGRESS"
  }
}
```

---

### PUT /api/v1/washing/:id/complete

세척 완료

**권한**: SUPERVISOR, MANAGER, ADMIN

**Request Body:**
```json
{
  "endTime": "2026-04-25T10:30:00.000Z",
  "outputQty": 296,
  "unit": "kg",
  "waterUsage": 450,
  "waterUsageUnit": "L",
  "ccpResults": {
    "residualSalt": { "value": 18.5, "standard": { "min": 15, "max": 22 }, "result": "PASS" },
    "microbiological": { "value": "< 10 CFU/g", "result": "PASS" }
  },
  "qualityResult": "PASS"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "wash_001",
    "status": "COMPLETED",
    "outputQty": 296,
    "qualityResult": "PASS",
    "completedAt": "2026-04-25T10:30:00.000Z"
  }
}
```

---

### GET /api/v1/washing/:id/ccp-compliance

CCP 준수 여부 확인

**권한**: ADMIN, MANAGER, SUPERVISOR, EXECUTIVE

**Path Parameters:** `id`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "washingId": "wash_001",
    "washingNo": "WSH-20260425-001",
    "overallCompliance": "PASS",
    "ccpPoints": [
      {
        "name": "잔류 염도",
        "measuredValue": 18.5,
        "unit": "%",
        "criticalLimit": { "min": 15, "max": 22 },
        "result": "PASS",
        "correctedAction": null
      },
      {
        "name": "미생물 검사",
        "measuredValue": "< 10 CFU/g",
        "criticalLimit": "< 100 CFU/g",
        "result": "PASS",
        "correctedAction": null
      }
    ]
  }
}
```

---

## 8. 금속검출 API

### GET /api/v1/metal-detection/results

금속검출 전수검사 이력

**권한**: ADMIN, MANAGER, SUPERVISOR

**Query Parameters:**
```
?page=1&limit=20&dateFrom=2026-04-01&result=ALL&washingId=wash_001
```

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "md_001",
      "detectionNo": "MD-20260425-001",
      "washingId": "wash_001",
      "lotNo": "LOT-20260421-GUL-001",
      "totalInspected": 596,
      "passed": 596,
      "failed": 0,
      "failRate": 0.0,
      "equipmentId": "eq_md_001",
      "equipmentName": "금속검출기 #1",
      "sensitivity": { "fe": 1.5, "nonFe": 2.0, "sus": 2.5 },
      "inspectedAt": "2026-04-25T14:00:00.000Z",
      "operator": "자동",
      "status": "COMPLETED"
    }
  ]
}
```

---

### POST /api/v1/metal-detection/manual

금속검출 수동 입력

**권한**: SUPERVISOR, WORKER, MANAGER, ADMIN

**Request Body:**
```json
{
  "washingId": "wash_001",
  "lotId": "lot_001",
  "inspectedQty": 596,
  "passedQty": 595,
  "failedQty": 1,
  "equipmentId": "eq_md_001",
  "inspectedAt": "2026-04-25T14:00:00.000Z",
  "operatorId": "usr_worker03",
  "failedItems": [
    {
      "itemNo": 312,
      "metalType": "FE",
      "size": 2.1,
      "productCode": "ITEM-20260425-312"
    }
  ]
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "md_002",
    "detectionNo": "MD-20260425-002",
    "status": "COMPLETED",
    "failedItems": [{ "id": "fail_001", "itemNo": 312, "dispositionStatus": "PENDING" }]
  }
}
```

---

### PUT /api/v1/metal-detection/:id/disposition

불합격품 처리 결정

**권한**: SUPERVISOR, MANAGER, ADMIN

**Path Parameters:** `id` — metal detection 결과 ID

**Request Body:**
```json
{
  "failedItemId": "fail_001",
  "disposition": "ISOLATE",
  "reason": "철분 2.1mm 검출, 격리 후 재검 실시",
  "reInspectionRequired": true,
  "disposedBy": "usr_supervisor01"
}
```

**disposition 값:** `ISOLATE` (격리) | `REINSPECT` (재검) | `DESTROY` (폐기)

**Response 200:**
```json
{
  "success": true,
  "data": {
    "failedItemId": "fail_001",
    "disposition": "ISOLATE",
    "disposedAt": "2026-04-25T14:30:00.000Z",
    "disposedBy": "김반장"
  },
  "message": "불합격품 처리가 완료되었습니다."
}
```

---

## 9. 포장 API

### GET /api/v1/packaging/realtime

실시간 포장기 데이터 (Redis 캐시, 10초 TTL)

**권한**: 모든 역할

**Query Parameters:** `?equipmentId=eq_pkg_001`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "equipments": [
      {
        "equipmentId": "eq_pkg_001",
        "name": "포장기 #1",
        "status": "RUNNING",
        "currentSpeed": 45,
        "unit": "팩/분",
        "todayCount": 3240,
        "currentLotNo": "LOT-20260421-GUL-001",
        "currentProductName": "참굴비 대 500g",
        "targetWeight": 500,
        "avgWeight": 501.2,
        "weightDeviation": 1.2,
        "rejectCount": 3,
        "lastUpdated": "2026-04-25T15:29:50.000Z"
      },
      {
        "equipmentId": "eq_pkg_002",
        "name": "포장기 #2",
        "status": "IDLE",
        "currentSpeed": 0,
        "todayCount": 0,
        "lastUpdated": "2026-04-25T15:29:50.000Z"
      }
    ],
    "summary": {
      "totalTodayCount": 3240,
      "runningCount": 1,
      "idleCount": 1
    }
  }
}
```

---

### GET /api/v1/packaging/results

포장 실적 조회

**권한**: ADMIN, MANAGER, SUPERVISOR, EXECUTIVE

**Query Parameters:** `?dateFrom=2026-04-01&dateTo=2026-04-30&productId=prod_001`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "pkg_001",
      "packagingNo": "PKG-20260425-001",
      "lotNo": "LOT-20260421-GUL-001",
      "productName": "참굴비 대 500g",
      "equipmentName": "포장기 #1",
      "inputQty": 296,
      "inputUnit": "kg",
      "outputQty": 580,
      "outputUnit": "팩",
      "rejectQty": 5,
      "startTime": "2026-04-25T13:00:00.000Z",
      "endTime": "2026-04-25T16:00:00.000Z",
      "operatorName": "최포장",
      "status": "COMPLETED"
    }
  ]
}
```

---

### POST /api/v1/packaging/labels

라벨 발행

**권한**: SUPERVISOR, MANAGER, ADMIN

**Request Body:**
```json
{
  "packagingId": "pkg_001",
  "lotNo": "LOT-20260421-GUL-001",
  "productId": "prod_001",
  "qty": 580,
  "labelType": "RETAIL",
  "printerId": "printer_001"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "labelBatchId": "LBL-20260425-001",
    "qty": 580,
    "printStatus": "PRINTING",
    "labels": [
      {
        "labelId": "LBL-20260425-001-0001",
        "barcode": "8801234567890",
        "qrCode": "https://mes.chunbo.co.kr/trace/LOT-20260421-GUL-001",
        "productName": "참굴비 대 500g",
        "lotNo": "LOT-20260421-GUL-001",
        "mfgDate": "2026-04-25",
        "expDate": "2026-10-25",
        "weight": "500g",
        "origin": "전남 영광"
      }
    ]
  }
}
```

---

## 10. 재고 API

### GET /api/v1/inventory/raw-materials

원료 재고 현황

**권한**: ADMIN, MANAGER, SUPERVISOR, EXECUTIVE

**Query Parameters:** `?location=냉동창고A&rawMaterialId=rm_001&belowSafetyStock=true`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "rawMaterialId": "rm_001",
      "rawMaterialName": "참조기 (굴비용)",
      "totalQty": 1250,
      "unit": "kg",
      "safetyStock": 200,
      "isBelowSafety": false,
      "lots": [
        {
          "lotNo": "LOT-20260421-GUL-001",
          "qty": 148,
          "location": "냉동창고 A-3",
          "expiryDate": "2027-04-21",
          "daysToExpiry": 366,
          "status": "IN_USE"
        },
        {
          "lotNo": "LOT-20260418-GUL-001",
          "qty": 1102,
          "location": "냉동창고 A-1",
          "expiryDate": "2027-04-18",
          "daysToExpiry": 363,
          "status": "STORED"
        }
      ]
    }
  ]
}
```

---

### GET /api/v1/inventory/finished-goods

완제품 재고 현황

**권한**: ADMIN, MANAGER, SUPERVISOR, EXECUTIVE

**Query Parameters:** `?productId=prod_001&location=완제품창고&belowSafetyStock=false`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "productId": "prod_001",
      "productName": "참굴비 대 500g",
      "totalQty": 1580,
      "unit": "팩",
      "safetyStock": 500,
      "isBelowSafety": false,
      "lots": [
        {
          "lotNo": "LOT-20260421-GUL-001",
          "packagingNo": "PKG-20260425-001",
          "qty": 580,
          "location": "완제품창고 B-2",
          "mfgDate": "2026-04-25",
          "expDate": "2026-10-25",
          "daysToExpiry": 188,
          "status": "READY"
        }
      ]
    }
  ]
}
```

---

### POST /api/v1/inventory/transactions

재고 이동/조정

**권한**: SUPERVISOR, MANAGER, ADMIN

**Request Body:**
```json
{
  "type": "TRANSFER",
  "itemType": "FINISHED_GOODS",
  "lotNo": "LOT-20260421-GUL-001",
  "productId": "prod_001",
  "qty": 200,
  "unit": "팩",
  "fromLocation": "완제품창고 B-2",
  "toLocation": "출하대기구역",
  "reason": "출하 사전 이동",
  "operatorId": "usr_supervisor01"
}
```

**type 값:** `TRANSFER` (이동) | `ADJUST_IN` (입고 조정) | `ADJUST_OUT` (출고 조정) | `WRITE_OFF` (폐기)

**Response 201:**
```json
{
  "success": true,
  "data": {
    "transactionId": "TXN-20260426-001",
    "type": "TRANSFER",
    "qty": 200,
    "completedAt": "2026-04-26T08:00:00.000Z"
  }
}
```

---

### GET /api/v1/inventory/summary

재고 요약 (대시보드용)

**권한**: 모든 역할

**Response 200:**
```json
{
  "success": true,
  "data": {
    "rawMaterials": {
      "totalItems": 3,
      "totalWeight": 3850,
      "unit": "kg",
      "belowSafetyCount": 0,
      "nearExpiryCount": 1
    },
    "finishedGoods": {
      "totalItems": 5,
      "totalPacks": 8420,
      "belowSafetyCount": 1,
      "nearExpiryCount": 0
    },
    "alerts": [
      { "type": "BELOW_SAFETY", "itemName": "장어 필레", "currentQty": 80, "safetyStock": 100 }
    ],
    "updatedAt": "2026-04-20T10:30:00.000Z"
  }
}
```

---

### GET /api/v1/inventory/transactions

재고 이동/조정 이력 조회

**권한**: SUPERVISOR, MANAGER, ADMIN

**Query Parameters:** `?page=1&limit=20&lotNo=CB-20260421-GUL-001&type=TRANSFER&dateFrom=2026-04-01&dateTo=2026-04-30`

| 파라미터 | 타입 | 설명 |
|---|---|---|
| lotNo | string | LOT 번호 검색 |
| type | string | TRANSFER \| ADJUST_IN \| ADJUST_OUT \| WRITE_OFF \| SHIP_OUT |
| dateFrom | date | 시작일 (YYYY-MM-DD) |
| dateTo | date | 종료일 (YYYY-MM-DD) |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "transactionNo": "TXN-20260426-001234",
      "type": "TRANSFER",
      "lotNo": "CB-20260421-GUL-001",
      "qty": 200,
      "unit": "kg",
      "fromLocation": "냉동창고 A-3",
      "toLocation": "출하대기구역",
      "reason": "출하 사전 이동",
      "createdAt": "2026-04-26T08:00:00.000Z",
      "createdBy": "김공장"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 5, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

---

## 11. 출하 API

### GET /api/v1/shipment/plans

출하 계획 목록

**권한**: ADMIN, MANAGER, SUPERVISOR, EXECUTIVE

**Query Parameters:** `?page=1&limit=20&dateFrom=2026-04-01&status=PLANNED&customerId=cust_001`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "shp_001",
      "shipmentNo": "SHP-20260426-001",
      "customerId": "cust_001",
      "customerName": "롯데마트 영등포점",
      "plannedDate": "2026-04-26",
      "deadline": "2026-04-26T14:00:00.000Z",
      "totalItems": 3,
      "totalQty": 650,
      "unit": "팩",
      "status": "PLANNED",
      "urgency": "NORMAL"
    }
  ]
}
```

---

### POST /api/v1/shipment/plans

출하 계획 등록

**권한**: MANAGER, ADMIN

**Request Body:**
```json
{
  "customerId": "cust_001",
  "plannedDate": "2026-04-26",
  "deadline": "2026-04-26T14:00:00.000Z",
  "vehicleNo": "서울12나5678",
  "driverName": "이운전",
  "items": [
    { "productId": "prod_001", "qty": 200, "unit": "팩", "lotNo": "LOT-20260421-GUL-001" },
    { "productId": "prod_002", "qty": 150, "unit": "팩", "lotNo": "LOT-20260420-EEL-001" }
  ]
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "shp_001",
    "shipmentNo": "SHP-20260426-001",
    "status": "PLANNED",
    "createdAt": "2026-04-20T11:00:00.000Z"
  }
}
```

---

### POST /api/v1/shipment/plans/:id/execute

출하 실행

**권한**: SUPERVISOR, MANAGER, ADMIN

**Path Parameters:** `id`

**Request Body:**
```json
{
  "actualShipDate": "2026-04-26T10:30:00.000Z",
  "vehicleNo": "서울12나5678",
  "driverName": "이운전",
  "driverPhone": "010-1234-5678",
  "items": [
    {
      "productId": "prod_001",
      "qty": 200,
      "unit": "팩",
      "lotNo": "LOT-20260421-GUL-001",
      "temperature": -17.5
    }
  ],
  "deliveryNote": "냉동 상태 유지 필수"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "shipmentId": "shp_001",
    "shipmentNo": "SHP-20260426-001",
    "status": "SHIPPED",
    "shippedAt": "2026-04-26T10:30:00.000Z",
    "waybillNo": "WB-20260426-001"
  },
  "message": "출하가 완료되었습니다. 재고가 차감되었습니다."
}
```

---

### GET /api/v1/shipment/deadline-dashboard

납기 대시보드

**권한**: ADMIN, MANAGER, SUPERVISOR, EXECUTIVE

**Response 200:**
```json
{
  "success": true,
  "data": {
    "today": {
      "total": 3,
      "completed": 1,
      "pending": 2,
      "overdue": 0
    },
    "upcoming7Days": {
      "total": 12,
      "atRisk": 1
    },
    "criticalShipments": [
      {
        "shipmentNo": "SHP-20260426-002",
        "customerName": "이마트 강남점",
        "deadline": "2026-04-26T12:00:00.000Z",
        "remainingHours": 1.5,
        "status": "IN_PREPARATION",
        "risk": "HIGH"
      }
    ]
  }
}
```

---

### GET /api/v1/shipment/history

출하 이력

**권한**: ADMIN, MANAGER, EXECUTIVE

**Query Parameters:** `?page=1&limit=20&dateFrom=2026-04-01&customerId=cust_001`

**Response 200:** 페이징된 출하 이력 목록

---

## 12. AI Agent API

### POST /api/v1/ai/chat

자연어 질의 (RAG AI Agent)

**권한**: ADMIN, MANAGER, SUPERVISOR, EXECUTIVE

**Request Body:**
```json
{
  "message": "오늘 입고된 참조기 LOT의 염장 조건을 알려줘",
  "sessionId": "sess_abc123",
  "context": {
    "currentPage": "salting",
    "selectedLotId": "lot_001"
  }
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "messageId": "msg_001",
    "sessionId": "sess_abc123",
    "response": "오늘(2026-04-21) 입고된 LOT-20260421-GUL-001(참조기 498kg)의 공정 기준서(ps_001)에 따른 염장 조건은 다음과 같습니다:\n\n• 염도: 20% (허용범위 18~22%)\n• 온도: 4°C (허용범위 2~6°C)\n• 시간: 72시간 (허용범위 68~76시간)\n\nAI 추천 조건: 염도 20.5%, 온도 4.0°C, 70시간 (봄철 조건 반영)",
    "sources": [
      { "type": "LOT", "id": "lot_001", "desc": "LOT-20260421-GUL-001 입고 데이터" },
      { "type": "PROCESS_STANDARD", "id": "ps_001", "desc": "참굴비 염장 공정 기준서 v2.1" }
    ],
    "suggestedActions": [
      { "action": "START_SALTING", "label": "염장 시작하기", "params": { "lotId": "lot_001" } }
    ],
    "responseTime": 1.24,
    "createdAt": "2026-04-21T09:00:00.000Z"
  }
}
```

---

### GET /api/v1/ai/chat/history

AI 대화 이력

**권한**: 본인 세션만 조회 가능 (ADMIN은 전체)

**Query Parameters:** `?sessionId=sess_abc123&page=1&limit=20`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "sessionId": "sess_abc123",
    "messages": [
      {
        "id": "msg_001",
        "role": "USER",
        "content": "오늘 입고된 참조기 LOT의 염장 조건을 알려줘",
        "createdAt": "2026-04-21T09:00:00.000Z"
      },
      {
        "id": "msg_002",
        "role": "ASSISTANT",
        "content": "오늘(2026-04-21) 입고된...",
        "createdAt": "2026-04-21T09:00:01.000Z"
      }
    ]
  },
  "pagination": { "page": 1, "limit": 20, "total": 24, "totalPages": 2, "hasNext": true, "hasPrev": false }
}
```

---

### POST /api/v1/ai/salting/recommend

염장 최적화 추천 (ML 모델)

**권한**: SUPERVISOR, MANAGER, ADMIN

(내용은 `POST /api/v1/salting/ai-recommend`와 동일 — AI 서버 직접 호출 버전)

---

### GET /api/v1/ai/salting/recommend/history

염장 AI 추천 이력 조회

**권한**: SUPERVISOR, MANAGER, ADMIN

**Query Parameters:** `?page=1&limit=20&rawMaterialId=1&dateFrom=2026-04-01&dateTo=2026-04-30`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "rawMaterialName": "참조기 (굴비용)",
      "qty": 300,
      "unit": "kg",
      "saltConc": 20.5,
      "temp": 4.0,
      "duration": 70,
      "confidence": 0.92,
      "basis": "최근 12개월 동일 원료 염장 이력 47건 분석 기반",
      "createdAt": "2026-04-20T10:30:00.000Z"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 12, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

---

### GET /api/v1/ai/daily-briefing

일일 공정 브리핑

**권한**: ADMIN, MANAGER, EXECUTIVE

**Query Parameters:** `?date=2026-04-20`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "date": "2026-04-20",
    "summary": "오늘 참조기 498kg 입고 완료, 염장 3배치 진행 중, 포장 실적 1,240팩 달성",
    "sections": {
      "incoming": {
        "title": "입고 현황",
        "content": "참조기(영광수산) 498kg 입고, 검수 합격",
        "items": [{ "type": "LOT", "ref": "LOT-20260421-GUL-001", "note": "품질 양호" }]
      },
      "production": {
        "title": "생산 현황",
        "content": "염장 3배치 진행 중 (총 850kg), 포장기 #1 가동률 92%",
        "highlights": ["참굴비 염장 72시간 기준 준수", "포장 실적 목표 대비 108%"]
      },
      "quality": {
        "title": "품질 현황",
        "content": "금속검출 불합격 0건, CCP 모두 적합",
        "alerts": []
      },
      "inventory": {
        "title": "재고 현황",
        "content": "완제품 재고 8,420팩, 원료 재고 3,850kg",
        "warnings": ["장어 필레 안전재고 미달 (현재 80kg / 기준 100kg)"]
      }
    },
    "aiInsights": [
      "이번 주 출하 3건 납기 준수율 100% 예상",
      "냉동창고 A-2 온도 이탈 1회 발생 — 압축기 점검 권장"
    ],
    "generatedAt": "2026-04-20T07:00:00.000Z"
  }
}
```

---

### GET /api/v1/ai/anomaly-alerts

AI 이상 감지 알림

**권한**: ADMIN, MANAGER, SUPERVISOR

**Query Parameters:** `?status=OPEN&severity=HIGH`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "anom_001",
      "type": "TEMP_ANOMALY",
      "severity": "MEDIUM",
      "title": "냉동창고 A-2 온도 패턴 이상",
      "description": "최근 48시간 온도 변동폭이 평균 대비 2.3배 증가. 압축기 성능 저하 가능성.",
      "confidence": 0.87,
      "affectedAsset": "냉동창고 A-2 / TEMP-FA-002",
      "recommendedAction": "압축기 점검 스케줄 확인 및 조기 점검 실시",
      "detectedAt": "2026-04-20T06:00:00.000Z",
      "status": "OPEN"
    }
  ]
}
```

---

## 13. 대시보드 API

### GET /api/v1/dashboard/overview

메인 대시보드 집계

**권한**: 모든 역할

**Response 200:**
```json
{
  "success": true,
  "data": {
    "date": "2026-04-20",
    "production": {
      "todayPackaging": 3240,
      "todayPackagingUnit": "팩",
      "targetPackaging": 3000,
      "achievementRate": 108.0,
      "activeProcesses": {
        "salting": 3,
        "washing": 1,
        "packaging": 1
      }
    },
    "quality": {
      "metalDetectionPassRate": 100.0,
      "ccpComplianceRate": 100.0,
      "todayDefects": 0
    },
    "inventory": {
      "rawMaterialKg": 3850,
      "finishedGoodsPacks": 8420,
      "alerts": 1
    },
    "shipment": {
      "todayCompleted": 1,
      "todayPending": 2,
      "overdueCount": 0
    },
    "temperature": {
      "normalZones": 7,
      "warningZones": 1,
      "alarmZones": 0
    },
    "equipment": {
      "running": 2,
      "idle": 1,
      "fault": 0
    }
  }
}
```

---

### GET /api/v1/dashboard/kpi

KPI 지표

**권한**: ADMIN, MANAGER, EXECUTIVE

**Query Parameters:** `?period=MONTHLY&year=2026&month=4`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "period": "2026-04",
    "kpis": {
      "productionVolume": { "value": 42800, "unit": "팩", "target": 40000, "achievementRate": 107.0 },
      "qualityPassRate": { "value": 99.8, "unit": "%", "target": 99.5 },
      "onTimeDeliveryRate": { "value": 98.5, "unit": "%", "target": 98.0 },
      "inventoryTurnover": { "value": 12.3, "unit": "회/월", "target": 10.0 },
      "tempDeviationCount": { "value": 3, "unit": "건", "target": 5, "status": "GOOD" },
      "saltingSuccessRate": { "value": 97.2, "unit": "%", "target": 95.0 },
      "energyUsage": { "value": 4320, "unit": "kWh", "target": 4500 }
    }
  }
}
```

---

### GET /api/v1/dashboard/process-status

공정별 현황

**권한**: 모든 역할

**Response 200:**
```json
{
  "success": true,
  "data": {
    "processes": [
      {
        "process": "INCOMING",
        "status": "IDLE",
        "todayCount": 1,
        "pendingCount": 0
      },
      {
        "process": "SALTING",
        "status": "RUNNING",
        "activeCount": 3,
        "details": [
          { "saltingNo": "SLT-20260422-001", "lotNo": "LOT-20260421-GUL-001", "remainHours": 15, "progress": 79 },
          { "saltingNo": "SLT-20260422-002", "lotNo": "LOT-20260418-GUL-001", "remainHours": 3, "progress": 96 }
        ]
      },
      {
        "process": "WASHING",
        "status": "RUNNING",
        "activeCount": 1
      },
      {
        "process": "METAL_DETECTION",
        "status": "IDLE",
        "todayPassRate": 100.0
      },
      {
        "process": "PACKAGING",
        "status": "RUNNING",
        "activeCount": 1,
        "todayCount": 3240,
        "unit": "팩"
      }
    ]
  }
}
```

---

## 14. 알림 API

### GET /api/v1/notifications

알림 목록

**권한**: 모든 역할 (본인 알림만 조회)

**Query Parameters:** `?page=1&limit=20&isRead=false&type=TEMP_ALERT`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "notif_001",
      "type": "TEMP_ALERT",
      "severity": "WARNING",
      "title": "온도 이탈 경보",
      "body": "냉동창고 A-2 온도가 기준 초과(-14.1°C / 기준 -15°C 이하)",
      "link": "/storage/alerts/alert_001",
      "isRead": false,
      "createdAt": "2026-04-20T10:25:00.000Z"
    },
    {
      "id": "notif_002",
      "type": "LOT_EXPIRY",
      "severity": "INFO",
      "title": "LOT 유통기한 임박",
      "body": "LOT-20260118-EEL-001 만료까지 30일 남았습니다.",
      "isRead": false,
      "createdAt": "2026-04-20T08:00:00.000Z"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 5, "totalPages": 1, "hasNext": false, "hasPrev": false }
}
```

---

### PUT /api/v1/notifications/:id/read

읽음 처리

**권한**: 모든 역할 (본인 알림만)

**Response 200:**
```json
{
  "success": true,
  "data": { "id": "notif_001", "isRead": true, "readAt": "2026-04-20T10:35:00.000Z" }
}
```

---

### GET /api/v1/notifications/unread-count

읽지 않은 알림 수

**권한**: 모든 역할

**Response 200:**
```json
{
  "success": true,
  "data": {
    "unreadCount": 5,
    "byType": {
      "TEMP_ALERT": 1,
      "LOT_EXPIRY": 1,
      "SYSTEM": 0,
      "AI_ANOMALY": 2,
      "SHIPMENT": 1
    }
  }
}
```

---

## 15. 설비관리 API

### GET /api/v1/equipment/status

설비 가동 현황

**권한**: 모든 역할

**Response 200:**
```json
{
  "success": true,
  "data": {
    "summary": { "total": 8, "running": 2, "idle": 5, "fault": 1, "maintenance": 0 },
    "equipments": [
      {
        "id": "eq_pkg_001",
        "name": "포장기 #1",
        "type": "PACKAGING",
        "status": "RUNNING",
        "operatingHoursToday": 5.5,
        "lastInspectionDate": "2026-04-10",
        "nextInspectionDate": "2026-05-10",
        "faultHistory30d": 0
      },
      {
        "id": "eq_md_001",
        "name": "금속검출기 #1",
        "type": "METAL_DETECTION",
        "status": "FAULT",
        "faultCode": "SENSOR_ERR_03",
        "faultSince": "2026-04-20T09:00:00.000Z",
        "lastInspectionDate": "2026-03-25",
        "nextInspectionDate": "2026-04-25"
      }
    ]
  }
}
```

---

### POST /api/v1/equipment/:id/inspection

설비 점검 기록 등록

**권한**: SUPERVISOR, MANAGER, ADMIN

**Path Parameters:** `id` — 설비 ID

**Request Body:**
```json
{
  "inspectionType": "PERIODIC",
  "inspectorId": "usr_supervisor01",
  "inspectedAt": "2026-04-20T09:00:00.000Z",
  "checkItems": [
    { "item": "구동벨트 상태", "result": "PASS", "note": "" },
    { "item": "센서 정밀도", "result": "PASS", "note": "0.1mm 이내" },
    { "item": "공압 라인", "result": "FAIL", "note": "미세 누기 발생" }
  ],
  "overallResult": "FAIL",
  "nextInspectionDate": "2026-05-20",
  "repairRequired": true,
  "repairMemo": "공압 라인 패킹 교체 필요"
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "insp_eq_001",
    "equipmentId": "eq_pkg_001",
    "overallResult": "FAIL",
    "repairTicketId": "REP-20260420-001"
  }
}
```

---

### POST /api/v1/equipment/:id/fault

설비 고장 신고

**권한**: WORKER, SUPERVISOR, MANAGER, ADMIN

**Request Body:**
```json
{
  "faultCode": "SENSOR_ERR_03",
  "description": "금속검출기 센서 오작동 — 정상 제품 연속 불합격 판정",
  "severity": "HIGH",
  "reportedBy": "usr_worker03",
  "reportedAt": "2026-04-20T09:00:00.000Z",
  "productionImpact": true
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "faultId": "FLT-20260420-001",
    "equipmentId": "eq_md_001",
    "status": "REPORTED",
    "notifiedTo": ["usr_manager01", "usr_supervisor01"]
  }
}
```

---

## 16. 시스템관리 API

### GET /api/v1/system/users

사용자 목록

**권한**: ADMIN

**Query Parameters:** `?page=1&limit=20&role=WORKER&status=ACTIVE`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "usr_001",
      "email": "worker01@chunbo.co.kr",
      "name": "김작업",
      "role": "WORKER",
      "department": "포장실",
      "phone": "010-1111-2222",
      "lastLoginAt": "2026-04-20T08:30:00.000Z",
      "status": "ACTIVE",
      "createdAt": "2026-01-10T09:00:00.000Z"
    }
  ]
}
```

---

### POST /api/v1/system/users

사용자 등록

**권한**: ADMIN

**Request Body:**
```json
{
  "email": "worker02@chunbo.co.kr",
  "password": "TempPass!23",
  "name": "이작업",
  "role": "WORKER",
  "department": "염장실",
  "phone": "010-3333-4444"
}
```

---

### PUT /api/v1/system/users/:id

사용자 수정

**권한**: ADMIN

---

### DELETE /api/v1/system/users/:id

사용자 비활성화

**권한**: ADMIN

---

### GET /api/v1/system/roles

역할 목록 및 권한 조회

**권한**: ADMIN

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "role": "ADMIN",
      "name": "시스템관리자",
      "permissions": ["*"],
      "userCount": 1
    },
    {
      "role": "MANAGER",
      "name": "공장장",
      "permissions": [
        "incoming:read", "incoming:write",
        "salting:read", "salting:write",
        "inventory:read", "inventory:write",
        "shipment:read", "shipment:write",
        "system:users:read"
      ],
      "userCount": 1
    },
    {
      "role": "SUPERVISOR",
      "name": "현장반장",
      "permissions": [
        "incoming:read", "incoming:write",
        "salting:read", "salting:write",
        "washing:read", "washing:write",
        "packaging:read", "packaging:write",
        "inventory:read"
      ],
      "userCount": 2
    },
    {
      "role": "WORKER",
      "name": "현장작업자",
      "permissions": [
        "incoming:read",
        "salting:read", "salting:write:limited",
        "washing:read", "washing:write:limited",
        "packaging:read"
      ],
      "userCount": 4
    },
    {
      "role": "EXECUTIVE",
      "name": "경영자",
      "permissions": [
        "dashboard:read", "kpi:read",
        "inventory:read", "shipment:read",
        "ai:read"
      ],
      "userCount": 1
    }
  ]
}
```

---

### PUT /api/v1/system/roles/:role

역할 권한 수정

**권한**: ADMIN

---

### GET /api/v1/system/logs

시스템 감사 로그

**권한**: ADMIN

**Query Parameters:**
```
?page=1&limit=50&dateFrom=2026-04-20&userId=usr_001&action=DELETE&module=INVENTORY
```

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "log_001",
      "userId": "usr_manager01",
      "userName": "김공장",
      "role": "MANAGER",
      "action": "UPDATE",
      "module": "SALTING",
      "resourceId": "salt_001",
      "description": "염장 공정 완료 처리",
      "ipAddress": "192.168.1.50",
      "userAgent": "Mozilla/5.0...",
      "requestId": "req_xyz789",
      "createdAt": "2026-04-25T08:35:00.000Z"
    }
  ]
}
```

---

## 17. WebSocket 이벤트 설계

### 연결 엔드포인트

```
ws://mes.chunbo.co.kr/ws
wss://mes.chunbo.co.kr/ws  (운영 환경 TLS 필수)
```

### 인증

```
// 연결 시 JWT 토큰을 쿼리 파라미터 또는 첫 번째 메시지로 전송
ws://mes.chunbo.co.kr/ws?token=eyJhbGci...

// 또는 연결 후 첫 메시지로 인증
{
  "type": "AUTH",
  "token": "eyJhbGci..."
}
```

### 구독 채널

```json
// 구독 요청
{
  "type": "SUBSCRIBE",
  "channels": ["temperature", "metal_detection", "packaging", "alerts"]
}

// 구독 확인 응답
{
  "type": "SUBSCRIBED",
  "channels": ["temperature", "metal_detection", "packaging", "alerts"]
}
```

---

### 이벤트: temperature_update

**전송 주기**: 30초  
**채널**: `temperature`

```json
{
  "type": "temperature_update",
  "timestamp": "2026-04-20T10:30:00.000Z",
  "data": {
    "sensors": [
      {
        "sensorId": "TEMP-FA-001",
        "zoneName": "냉동창고 A-1",
        "temp": -17.3,
        "unit": "°C",
        "status": "NORMAL",
        "standard": { "min": -20, "max": -15 }
      },
      {
        "sensorId": "TEMP-FA-002",
        "zoneName": "냉동창고 A-2",
        "temp": -14.1,
        "unit": "°C",
        "status": "WARNING",
        "standard": { "min": -20, "max": -15 }
      }
    ]
  }
}
```

---

### 이벤트: metal_detection_result

**전송 시점**: 금속검출 결과 입력 즉시  
**채널**: `metal_detection`

```json
{
  "type": "metal_detection_result",
  "timestamp": "2026-04-25T14:05:00.000Z",
  "data": {
    "detectionId": "md_001",
    "equipmentId": "eq_md_001",
    "equipmentName": "금속검출기 #1",
    "lotNo": "LOT-20260421-GUL-001",
    "itemNo": 312,
    "result": "FAIL",
    "metalType": "FE",
    "size": 2.1,
    "severity": "CRITICAL",
    "action": "EJECT"
  }
}
```

---

### 이벤트: packaging_count

**전송 주기**: 10초  
**채널**: `packaging`

```json
{
  "type": "packaging_count",
  "timestamp": "2026-04-25T15:29:50.000Z",
  "data": {
    "equipmentId": "eq_pkg_001",
    "equipmentName": "포장기 #1",
    "todayCount": 3240,
    "currentSpeed": 45,
    "unit": "팩/분",
    "currentLotNo": "LOT-20260421-GUL-001",
    "status": "RUNNING",
    "rejectCount": 3
  }
}
```

---

### 이벤트: alert_new

**전송 시점**: 새 알림 발생 즉시  
**채널**: `alerts`

```json
{
  "type": "alert_new",
  "timestamp": "2026-04-20T10:25:00.000Z",
  "data": {
    "alertId": "alert_001",
    "alertType": "TEMP_HIGH",
    "severity": "WARNING",
    "title": "온도 이탈 경보",
    "body": "냉동창고 A-2 온도가 기준 초과 (-14.1°C)",
    "affectedAsset": "냉동창고 A-2",
    "link": "/storage/alerts/alert_001",
    "targetRoles": ["ADMIN", "MANAGER", "SUPERVISOR"],
    "soundAlert": true
  }
}
```

---

### 이벤트: process_status_change

**전송 시점**: 공정 상태 변경 즉시  
**채널**: `process`

```json
{
  "type": "process_status_change",
  "timestamp": "2026-04-25T08:00:00.000Z",
  "data": {
    "process": "SALTING",
    "processId": "salt_001",
    "processNo": "SLT-20260422-001",
    "previousStatus": "IN_PROGRESS",
    "newStatus": "COMPLETED",
    "lotNo": "LOT-20260421-GUL-001"
  }
}
```

---

## 18. 파일 업로드 API 설계

### S3 Presigned URL 방식 플로우

```
[클라이언트]                [MES API 서버]              [AWS S3]
     │                           │                          │
     │ 1. POST /photos (파일정보) │                          │
     │ ─────────────────────────>│                          │
     │                           │ 2. Presigned URL 생성    │
     │                           │ ──────────────────────── │
     │                           │ ──────────────────────── │
     │ 3. { uploadUrls: [...] }  │                          │
     │ <─────────────────────────│                          │
     │                           │                          │
     │ 4. PUT <uploadUrl> (파일) │                          │
     │ ─────────────────────────────────────────────────────>
     │                           │                          │
     │ 5. 200 OK                 │                          │
     │ <─────────────────────────────────────────────────────
     │                           │                          │
     │ 6. POST /photos/confirm   │                          │
     │ ─────────────────────────>│                          │
     │                           │ 7. DB 저장 & 검증        │
     │ 8. { success: true }      │                          │
     │ <─────────────────────────│                          │
```

### S3 파일 키 규칙

```
incoming/inspections/{inspectionId}/{timestamp}_{originalFileName}
equipment/inspections/{equipmentId}/{timestamp}_{originalFileName}
labels/{packagingId}/{labelBatchId}.pdf
```

### POST /api/v1/incoming/inspections/:id/photos/confirm

업로드 완료 확인 등록

**권한**: SUPERVISOR, WORKER, MANAGER, ADMIN

**Request Body:**
```json
{
  "fileKeys": [
    "incoming/insp_001/photo1.jpg",
    "incoming/insp_001/photo2.jpg"
  ]
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "inspectionId": "insp_001",
    "photos": [
      {
        "id": "photo_001",
        "fileKey": "incoming/insp_001/photo1.jpg",
        "url": "https://chunbo-mes-cdn.cloudfront.net/incoming/insp_001/photo1.jpg",
        "uploadedAt": "2026-04-21T09:35:00.000Z"
      }
    ]
  }
}
```

### 파일 제한 정책

| 구분 | 제한 |
|---|---|
| 최대 파일 크기 | 10MB |
| 허용 타입 | image/jpeg, image/png, image/webp, application/pdf |
| 최대 파일 수 (1회) | 10개 |
| Presigned URL 유효시간 | 5분 |

---

## 19. 에러 코드 정의

### AUTH — 인증/인가

| 코드 | HTTP | 메시지 |
|---|---|---|
| AUTH_001 | 401 | 이메일 또는 비밀번호가 올바르지 않습니다. |
| AUTH_002 | 401 | Access Token이 만료되었습니다. |
| AUTH_003 | 401 | Refresh Token이 만료되었습니다. 다시 로그인해주세요. |
| AUTH_004 | 401 | 유효하지 않은 토큰입니다. |
| AUTH_005 | 403 | 해당 작업을 수행할 권한이 없습니다. |
| AUTH_006 | 403 | 계정이 비활성화되었습니다. 관리자에게 문의하세요. |
| AUTH_007 | 429 | 로그인 시도 횟수 초과. 5분 후 다시 시도하세요. |

### LOT — LOT 관리

| 코드 | HTTP | 메시지 |
|---|---|---|
| LOT_001 | 404 | LOT을 찾을 수 없습니다. |
| LOT_002 | 409 | 이미 공정에 사용 중인 LOT입니다. |
| LOT_003 | 422 | LOT 수량이 부족합니다. |
| LOT_004 | 422 | 유효기간이 만료된 LOT입니다. |
| LOT_005 | 409 | LOT 번호가 이미 존재합니다. |

### INCOMING — 입고검수

| 코드 | HTTP | 메시지 |
|---|---|---|
| INCOMING_001 | 404 | 입고 계획을 찾을 수 없습니다. |
| INCOMING_002 | 409 | 이미 시작된 입고 계획입니다. |
| INCOMING_003 | 422 | 검수 데이터가 완성되지 않았습니다. |
| INCOMING_004 | 409 | 검수가 이미 완료된 입고건입니다. |
| INCOMING_005 | 422 | 실제 수량이 계획 수량을 초과합니다. |

### SALTING — 염장공정

| 코드 | HTTP | 메시지 |
|---|---|---|
| SALTING_001 | 404 | 염장 공정을 찾을 수 없습니다. |
| SALTING_002 | 409 | 해당 LOT은 이미 염장 중입니다. |
| SALTING_003 | 422 | 염도 값이 허용 범위를 벗어났습니다. |
| SALTING_004 | 422 | 염장 탱크가 사용 중입니다. |
| SALTING_005 | 409 | 이미 완료된 염장 공정입니다. |

### INVENTORY — 재고

| 코드 | HTTP | 메시지 |
|---|---|---|
| INVENTORY_001 | 422 | 재고가 부족합니다. |
| INVENTORY_002 | 404 | 재고 항목을 찾을 수 없습니다. |
| INVENTORY_003 | 422 | 이동 출발지와 도착지가 동일합니다. |
| INVENTORY_004 | 422 | 창고 용량을 초과합니다. |

### SHIPMENT — 출하

| 코드 | HTTP | 메시지 |
|---|---|---|
| SHIPMENT_001 | 404 | 출하 계획을 찾을 수 없습니다. |
| SHIPMENT_002 | 409 | 이미 출하된 계획입니다. |
| SHIPMENT_003 | 422 | 출하 수량이 재고보다 많습니다. |
| SHIPMENT_004 | 422 | 출하 납기일이 지났습니다. |

### EQUIPMENT — 설비

| 코드 | HTTP | 메시지 |
|---|---|---|
| EQUIPMENT_001 | 404 | 설비를 찾을 수 없습니다. |
| EQUIPMENT_002 | 409 | 설비가 가동 중입니다. 중단 후 다시 시도하세요. |
| EQUIPMENT_003 | 422 | 설비 점검 주기가 초과되었습니다. |

### FILE — 파일 업로드

| 코드 | HTTP | 메시지 |
|---|---|---|
| FILE_001 | 413 | 파일 크기가 10MB를 초과합니다. |
| FILE_002 | 422 | 허용되지 않는 파일 형식입니다. |
| FILE_003 | 410 | Presigned URL이 만료되었습니다. 다시 요청하세요. |
| FILE_004 | 422 | 한 번에 최대 10개 파일만 업로드 가능합니다. |

### SYSTEM — 공통

| 코드 | HTTP | 메시지 |
|---|---|---|
| SYS_001 | 400 | 요청 데이터 형식이 올바르지 않습니다. |
| SYS_002 | 404 | 요청한 리소스를 찾을 수 없습니다. |
| SYS_003 | 409 | 중복된 데이터입니다. |
| SYS_004 | 429 | 요청이 너무 많습니다. 잠시 후 다시 시도하세요. |
| SYS_005 | 500 | 서버 내부 오류가 발생했습니다. |
| SYS_006 | 503 | 서비스가 일시적으로 사용 불가합니다. |

---

## 20. API 보안 설계

### 20.1 Rate Limiting 정책

| 대상 | 제한 | 초과 시 |
|---|---|---|
| 로그인 API | IP당 5회/분 | 5분 잠금 (AUTH_007) |
| 일반 API (인증 후) | 사용자당 200회/분 | 429 반환 |
| 파일 업로드 | 사용자당 20회/분 | 429 반환 |
| AI Chat API | 사용자당 30회/분 | 429 반환 |
| WebSocket 메시지 | 연결당 60회/분 | 연결 종료 |

Rate Limit 응답 헤더:
```
X-RateLimit-Limit: 200
X-RateLimit-Remaining: 145
X-RateLimit-Reset: 1745123520
Retry-After: 30  (초과 시)
```

---

### 20.2 CORS 설정

```typescript
// cors.config.ts
const corsOptions = {
  origin: [
    'https://mes.chunbo.co.kr',
    'https://app.chunbo.co.kr',
    ...(process.env.NODE_ENV === 'development' ? ['http://localhost:3000'] : [])
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
  credentials: true,      // Refresh Token Cookie 전송 허용
  maxAge: 86400           // Preflight 캐시 24시간
};
```

---

### 20.3 입력값 검증 (Zod 스키마 예시)

```typescript
// schemas/incoming.schema.ts
import { z } from 'zod';

export const CreateInspectionSchema = z.object({
  planId: z.string().uuid(),
  inspectorId: z.string().uuid(),
  actualQty: z.number().positive().max(10000),
  unit: z.enum(['kg', 'g', 'ton', 'box', '팩']),
  temperature: z.number().min(-40).max(30),
  appearance: z.enum(['GOOD', 'FAIR', 'POOR']),
  odor: z.enum(['NORMAL', 'SLIGHT', 'STRONG']),
  packaging: z.enum(['INTACT', 'MINOR_DAMAGE', 'MAJOR_DAMAGE']),
  freshness: z.number().int().min(1).max(5),
  pesticide: z.enum(['PASS', 'FAIL', 'PENDING']),
  microbial: z.enum(['PASS', 'FAIL', 'PENDING']),
  memo: z.string().max(500).optional()
});

export const StartSaltingSchema = z.object({
  lotId: z.string().uuid(),
  productId: z.string().uuid(),
  processStandardId: z.string().uuid(),
  targetQty: z.number().positive().max(5000),
  unit: z.enum(['kg', 'g', 'ton']),
  tankId: z.string().min(1).max(20),
  operatorId: z.string().uuid(),
  actualParameters: z.object({
    saltConcentration: z.number().min(0).max(100),
    temperature: z.number().min(-10).max(30)
  }),
  plannedEndTime: z.string().datetime()
});

export const LoginSchema = z.object({
  email: z.string().email().max(100),
  password: z.string().min(8).max(100)
});
```

---

### 20.4 보안 응답 헤더

```typescript
// security-headers.middleware.ts
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Content-Security-Policy', "default-src 'self'");
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.removeHeader('X-Powered-By');
  next();
});
```

---

### 20.5 SQL Injection 방지 (Prisma ORM 사용)

```typescript
// 안전한 예시 — Prisma 파라미터 바인딩 사용
const lot = await prisma.lot.findUnique({
  where: { id: lotId }   // 자동 이스케이핑
});

// 위험한 예시 — 절대 사용 금지
// const query = `SELECT * FROM lots WHERE id = '${lotId}'`;
```

---

### 20.6 JWT 보안 설정

```typescript
// jwt.config.ts
export const jwtConfig = {
  accessToken: {
    secret: process.env.JWT_ACCESS_SECRET,   // 최소 256bit 랜덤 시크릿
    expiresIn: '1h',
    algorithm: 'HS256' as const
  },
  refreshToken: {
    secret: process.env.JWT_REFRESH_SECRET,  // 별도 시크릿
    expiresIn: '7d',
    algorithm: 'HS256' as const
  }
};

export const refreshCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,   // 7일 (ms)
  path: '/api/v1/auth/refresh'
};
```

---

*문서 끝 — CB-MES-API-001 v1.0*
