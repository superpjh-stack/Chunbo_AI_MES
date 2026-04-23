import logging
import time
import threading

logger = logging.getLogger(__name__)


class RetrySender:
    """Cloud 연결 복구 후 SQLite 버퍼에 쌓인 항목을 순서대로 재전송"""

    def __init__(self, local_buffer, mqtt_publisher, config: dict):
        self._buffer = local_buffer
        self._mqtt = mqtt_publisher
        self._max_rate = config["buffer"]["max_retry_rate"]  # records/sec
        self._retry_interval = config["buffer"]["retry_interval"]
        self._running = False
        self._thread: threading.Thread | None = None

    def start(self):
        self._running = True
        self._thread = threading.Thread(target=self._loop, name="retry-sender", daemon=True)
        self._thread.start()
        logger.info("RetrySender 시작")

    def stop(self):
        self._running = False
        if self._thread:
            self._thread.join(timeout=5)

    def _loop(self):
        while self._running:
            try:
                if self._mqtt.is_connected():
                    pending = self._buffer.pop_pending(limit=self._max_rate)
                    if pending:
                        logger.info("버퍼 재전송 시작: %d건", len(pending))
                        self._flush(pending)
                        self._buffer.purge_sent()
            except Exception:
                logger.exception("재전송 루프 오류")
            time.sleep(self._retry_interval)

    def _flush(self, records: list[dict]):
        interval = 1.0 / self._max_rate
        for record in records:
            if not self._running:
                break
            try:
                import json
                payload = json.loads(record["payload"])
                ok = self._mqtt.publish(record["topic"], payload, qos=record["qos"])
                if ok:
                    self._buffer.mark_sent(record["id"])
                else:
                    self._buffer.increment_retry(record["id"])
            except Exception:
                logger.exception("레코드 재전송 실패: id=%d", record["id"])
                self._buffer.increment_retry(record["id"])
            time.sleep(interval)
