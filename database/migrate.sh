#!/usr/bin/env bash
# ============================================================
# 천보수산 AI MES - PostgreSQL 마이그레이션 실행 스크립트
# 사용법: bash database/migrate.sh
# ============================================================

DB_HOST="${PGHOST:-localhost}"
DB_PORT="${PGPORT:-5432}"
DB_USER="${PGUSER:-postgres}"
DB_NAME="chunbo_mes"

MIGRATIONS_DIR="$(dirname "$0")/migrations"

echo "=== 천보수산 AI MES - DB 마이그레이션 ==="
echo "Host: $DB_HOST:$DB_PORT  DB: $DB_NAME  User: $DB_USER"
echo ""

# DB 생성 (이미 있으면 무시)
echo "[1/3] 데이터베이스 생성..."
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -c \
  "CREATE DATABASE $DB_NAME ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C' TEMPLATE template0;" \
  2>/dev/null || echo "  → $DB_NAME 이미 존재 (건너뜀)"

# V1 스키마
echo "[2/3] V1 스키마 생성..."
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
  -f "$MIGRATIONS_DIR/pg_V1__init_schema.sql"

if [ $? -ne 0 ]; then
  echo "  ✗ V1 실패. 중단합니다."
  exit 1
fi
echo "  ✓ V1 완료 (20개 테이블 + 트리거)"

# V2 시드 데이터
echo "[3/3] V2 기준 데이터 입력..."
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
  -f "$MIGRATIONS_DIR/pg_V2__seed_master_data.sql"

if [ $? -ne 0 ]; then
  echo "  ✗ V2 실패."
  exit 1
fi
echo "  ✓ V2 완료 (역할/원료/제품/설비/관리자)"

echo ""
echo "=== 마이그레이션 완료 ==="
echo "접속 확인: psql -U $DB_USER -d $DB_NAME"
