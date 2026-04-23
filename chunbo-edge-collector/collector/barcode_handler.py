import logging
import threading
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


class BarcodeHandler:
    """
    내포장실 바코드 스캐너 이벤트 처리.
    스캐너는 USB HID(가상 키보드)로 연결되며, 스캔 결과를 줄바꿈 단위로 읽음.
    읽은 바코드는 REST API로 직접 Cloud MES에 전송 (MQTT 아닌 HTTP POST).
    """

    def __init__(self, config: dict, on_scan_callback):
        self._edge_id = config["edge"]["id"]
        self._on_scan = on_scan_callback
        self._device_path = config.get("barcode", {}).get("device", "/dev/input/barcode0")
        self._running = False
        self._thread: threading.Thread | None = None

    def start(self):
        self._running = True
        self._thread = threading.Thread(
            target=self._read_loop,
            name="barcode-handler",
            daemon=True,
        )
        self._thread.start()
        logger.info("바코드 핸들러 시작: %s", self._device_path)

    def stop(self):
        self._running = False
        if self._thread:
            self._thread.join(timeout=3)

    def _read_loop(self):
        try:
            with open(self._device_path, "r") as f:
                while self._running:
                    line = f.readline()
                    if line:
                        barcode = line.strip()
                        if barcode:
                            self._handle(barcode)
        except FileNotFoundError:
            logger.warning("바코드 장치 없음: %s — 시뮬레이션 모드로 전환", self._device_path)
            self._simulate()
        except Exception:
            logger.exception("바코드 읽기 오류")

    def _handle(self, barcode: str):
        payload = {
            "edgeId": self._edge_id,
            "barcode": barcode,
            "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        }
        logger.info("바코드 스캔: %s", barcode)
        self._on_scan(payload)

    def _simulate(self):
        """장치 없는 환경(개발/테스트)에서 바코드 입력 대기 — stdin 사용"""
        import sys
        logger.info("바코드 시뮬레이션: stdin에서 입력 대기")
        while self._running:
            try:
                line = sys.stdin.readline()
                if line:
                    barcode = line.strip()
                    if barcode:
                        self._handle(barcode)
            except Exception:
                break
