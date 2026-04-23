import json
import logging
import os
import sqlite3
import threading
from typing import Optional

logger = logging.getLogger(__name__)

_SCHEMA = """
CREATE TABLE IF NOT EXISTS edge_buffer (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    topic       TEXT    NOT NULL,
    payload     TEXT    NOT NULL,
    qos         INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT    NOT NULL,
    retry_count INTEGER NOT NULL DEFAULT 0,
    sent        INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_sent ON edge_buffer(sent, created_at);
"""


class LocalBuffer:
    def __init__(self, config: dict):
        buf_cfg = config["buffer"]
        self._db_path = buf_cfg["db_path"]
        self._max_bytes = buf_cfg["max_size_mb"] * 1024 * 1024
        self._retention_days = buf_cfg["retention_days"]
        self._lock = threading.Lock()
        self._init_db()

    def _init_db(self):
        os.makedirs(os.path.dirname(self._db_path), exist_ok=True)
        with self._connect() as conn:
            conn.executescript(_SCHEMA)

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self._db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def push(self, topic: str, payload: dict, qos: int = 1) -> Optional[int]:
        if not self._has_capacity():
            logger.warning("버퍼 용량 초과 — 가장 오래된 항목 제거 후 재시도")
            self._evict_oldest(100)

        from datetime import datetime, timezone
        now = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        with self._lock:
            try:
                with self._connect() as conn:
                    cur = conn.execute(
                        "INSERT INTO edge_buffer (topic, payload, qos, created_at) VALUES (?, ?, ?, ?)",
                        (topic, json.dumps(payload), qos, now),
                    )
                    return cur.lastrowid
            except Exception:
                logger.exception("버퍼 저장 실패")
                return None

    def pop_pending(self, limit: int = 100) -> list[dict]:
        with self._lock:
            try:
                with self._connect() as conn:
                    rows = conn.execute(
                        "SELECT * FROM edge_buffer WHERE sent=0 ORDER BY created_at LIMIT ?",
                        (limit,),
                    ).fetchall()
                    return [dict(r) for r in rows]
            except Exception:
                logger.exception("버퍼 읽기 실패")
                return []

    def mark_sent(self, row_id: int):
        with self._lock:
            try:
                with self._connect() as conn:
                    conn.execute("UPDATE edge_buffer SET sent=1 WHERE id=?", (row_id,))
            except Exception:
                logger.exception("버퍼 상태 업데이트 실패: id=%d", row_id)

    def increment_retry(self, row_id: int):
        with self._lock:
            try:
                with self._connect() as conn:
                    conn.execute(
                        "UPDATE edge_buffer SET retry_count=retry_count+1 WHERE id=?",
                        (row_id,),
                    )
            except Exception:
                logger.exception("재시도 카운트 업데이트 실패: id=%d", row_id)

    def purge_sent(self):
        """전송 완료 항목 및 보존 기간 초과 항목 정리"""
        from datetime import datetime, timezone, timedelta
        cutoff = (
            datetime.now(timezone.utc) - timedelta(days=self._retention_days)
        ).isoformat().replace("+00:00", "Z")
        with self._lock:
            try:
                with self._connect() as conn:
                    conn.execute("DELETE FROM edge_buffer WHERE sent=1")
                    conn.execute("DELETE FROM edge_buffer WHERE created_at < ?", (cutoff,))
            except Exception:
                logger.exception("버퍼 정리 실패")

    def pending_count(self) -> int:
        with self._lock:
            try:
                with self._connect() as conn:
                    row = conn.execute(
                        "SELECT COUNT(*) FROM edge_buffer WHERE sent=0"
                    ).fetchone()
                    return row[0] if row else 0
            except Exception:
                return 0

    def _has_capacity(self) -> bool:
        try:
            return os.path.getsize(self._db_path) < self._max_bytes
        except FileNotFoundError:
            return True

    def _evict_oldest(self, count: int):
        with self._lock:
            try:
                with self._connect() as conn:
                    conn.execute(
                        "DELETE FROM edge_buffer WHERE id IN "
                        "(SELECT id FROM edge_buffer WHERE sent=0 ORDER BY created_at LIMIT ?)",
                        (count,),
                    )
            except Exception:
                logger.exception("버퍼 강제 제거 실패")
