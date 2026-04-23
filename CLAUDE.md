# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**Chunbo AI MES** — 천보수산 유한회사 스마트공장 MES+AI 시스템.

- **Backend**: `backend/` — Node.js/Express (MES API)
- **AI Server**: Python FastAPI (별도 구현 예정)
- **DB**: PostgreSQL 16 (로컬) + Redis 7 + InfluxDB v2
- **Design Docs**: `docs/02-design/` — API설계서, 스키마설계, 아키텍처

## Build / Run

```bash
cd backend
cp .env.example .env        # 환경변수 설정
npm install
node src/db/migrate.js      # DB 테이블 생성 (MES 전용 테이블)
npm run dev                 # 개발 서버 (포트 4000, 프런트는 3000)
```

## API 구조 (v1.0 구현 완료)

| 모듈 | 경로 | 상태 |
|------|------|------|
| 인증 | `/api/v1/auth` | ✅ |
| 기준정보 | `/api/v1/master` | ✅ |
| 입고검수 | `/api/v1/incoming` | ✅ |
| 재고관리 | `/api/v1/inventory` | ✅ |
| 출하관리 | `/api/v1/shipment` | ✅ |
| AI Agent | `/api/v1/ai` | ✅ (FastAPI 프록시) |

## Workflow

This project uses the **bkit vibecoding kit** (v1.5.3) PDCA methodology:

- PDCA status is tracked in `docs/.pdca-status.json`
- Session metadata is stored in `docs/.bkit-memory.json`
- Development level: **Dynamic** (fullstack)

When starting a new feature, follow the PDCA pipeline:
1. `/pdca plan {feature}` — define requirements
2. `/pdca design {feature}` — create design documents
3. `/pdca do {feature}` — implement
4. `/pdca analyze {feature}` — gap analysis (target ≥ 90% match rate)
5. `/pdca report {feature}` — completion report
