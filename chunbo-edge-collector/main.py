"""
Chunbo AI MES — Edge Collector
실행: python main.py [--config config/config.yaml]
"""

import argparse
import logging
import logging.handlers
import os
import signal
import sys
import threading
import time

import requests
import yaml

from buffer.local_buffer import LocalBuffer
from buffer.retry_sender import RetrySender
from collector.barcode_handler import BarcodeHandler
from collector.opcua_collector import OPCUACollector
from collector.rs485_collector import RS485Collector
from processor.alarm_detector import AlarmDetector
from processor.data_normalizer import DataNormalizer
from publisher.mqtt_publisher import MQTTPublisher


def load_config(path: str) -> dict:
    with open(path) as f:
        raw = f.read()
    # 환경변수 치환 (${VAR_NAME} 형식)
    import re
    def replacer(m):
        return os.environ.get(m.group(1), m.group(0))
    raw = re.sub(r"\$\{([^}]+)\}", replacer, raw)
    return yaml.safe_load(raw)


def setup_logging(config: dict):
    log_cfg = config.get("logging", {})
    level = getattr(logging, log_cfg.get("level", "INFO"))
    log_file = log_cfg.get("file", "/var/log/chunbo-edge/collector.log")
    os.makedirs(os.path.dirname(log_file), exist_ok=True)

    handler = logging.handlers.RotatingFileHandler(
        log_file,
        maxBytes=log_cfg.get("max_bytes", 10 * 1024 * 1024),
        backupCount=log_cfg.get("backup_count", 5),
    )
    logging.basicConfig(
        level=level,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
        handlers=[handler, logging.StreamHandler(sys.stdout)],
    )


class EdgeCollector:
    def __init__(self, config: dict):
        self._config = config
        self._edge_id = config["edge"]["id"]

        self._buffer = LocalBuffer(config)
        self._mqtt = MQTTPublisher(config, on_disconnect_callback=self._on_mqtt_disconnect)
        firmware = config["edge"].get("firmware_version", "")
        self._normalizer = DataNormalizer(self._edge_id, firmware)
        self._alarm_detector = AlarmDetector(config, on_alarm_callback=self._on_alarm)

        self._rs485 = RS485Collector(config, self._normalizer, self._alarm_detector, self._on_data)
        self._opcua = OPCUACollector(config, self._normalizer, self._on_data)
        self._barcode = BarcodeHandler(config, self._on_barcode_scan)
        self._retry_sender = RetrySender(self._buffer, self._mqtt, config)

        self._heartbeat_interval = config["alarm"]["heartbeat_interval"]
        self._running = False

    def start(self):
        logging.getLogger(__name__).info("Edge Collector 시작: %s", self._edge_id)
        self._running = True

        self._mqtt.connect()
        self._rs485.start()
        self._opcua.start()
        self._barcode.start()
        self._retry_sender.start()

        # 헬스체크 주기 타이머
        threading.Thread(target=self._heartbeat_loop, name="heartbeat", daemon=True).start()

        # 버퍼 정리 주기 타이머 (1시간마다)
        threading.Thread(target=self._buffer_purge_loop, name="buffer-purge", daemon=True).start()

    def stop(self):
        self._running = False
        self._rs485.stop()
        self._opcua.stop()
        self._barcode.stop()
        self._retry_sender.stop()
        self._mqtt.publish_status({"status": "offline"})
        self._mqtt.disconnect()
        logging.getLogger(__name__).info("Edge Collector 종료")

    def _on_data(self, topic: str, payload: dict, qos: int = 1):
        if self._mqtt.is_connected():
            ok = self._mqtt.publish(topic, payload, qos)
            if not ok:
                self._buffer.push(topic, payload, qos)
        else:
            self._buffer.push(topic, payload, qos)

    def _on_barcode_scan(self, payload: dict):
        """바코드 스캔은 REST API로 직접 전송"""
        cloud_url = self._config.get("cloud", {}).get("api_url", "")
        if not cloud_url:
            logging.getLogger(__name__).warning("Cloud API URL 미설정 — 바코드 데이터 버퍼 저장")
            self._buffer.push("chunbo/edge/barcode", payload)
            return
        try:
            resp = requests.post(
                f"{cloud_url}/api/v1/barcode/scan",
                json=payload,
                timeout=5,
            )
            resp.raise_for_status()
        except Exception:
            logging.getLogger(__name__).exception("바코드 REST 전송 실패 — 버퍼 저장")
            self._buffer.push("chunbo/edge/barcode", payload)

    def _on_alarm(self, alarm):
        logging.getLogger(__name__).warning("알람 발생: %s — %s", alarm.alarm_type, alarm.description)

    def _on_mqtt_disconnect(self, rc: int):
        logging.getLogger(__name__).warning("MQTT 연결 끊김 (rc=%d) — 버퍼링 모드", rc)

    def _heartbeat_loop(self):
        while self._running:
            self._mqtt.publish_heartbeat()
            time.sleep(self._heartbeat_interval)

    def _buffer_purge_loop(self):
        while self._running:
            self._buffer.purge_sent()
            time.sleep(3600)


def main():
    parser = argparse.ArgumentParser(description="Chunbo AI MES Edge Collector")
    parser.add_argument("--config", default="config/config.yaml", help="설정 파일 경로")
    args = parser.parse_args()

    config = load_config(args.config)
    setup_logging(config)
    logger = logging.getLogger(__name__)

    collector = EdgeCollector(config)
    collector.start()

    def shutdown(signum, frame):
        logger.info("종료 신호 수신 (signal=%d)", signum)
        collector.stop()
        sys.exit(0)

    signal.signal(signal.SIGTERM, shutdown)
    signal.signal(signal.SIGINT, shutdown)

    logger.info("Edge Collector 실행 중 (Ctrl+C로 종료)")
    while True:
        time.sleep(1)


if __name__ == "__main__":
    main()
