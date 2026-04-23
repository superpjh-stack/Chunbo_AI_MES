import asyncio
import logging
from abc import ABC, abstractmethod
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


class BaseDevice(ABC):
    def __init__(self, device_id: str, config: dict, publisher):
        self.device_id = device_id
        self.config = config
        self.publisher = publisher
        self._device_cfg = self._find_device_cfg(device_id, config)

    def _find_device_cfg(self, device_id: str, config: dict) -> dict:
        for section in ("rs485", "opcua"):
            for dev in config.get(section, {}).get("devices", []):
                if dev["id"] == device_id:
                    return dev
        raise ValueError(f"설비 설정 없음: {device_id}")

    @abstractmethod
    async def read(self) -> dict:
        """설비에서 데이터를 읽어 dict 반환"""

    @abstractmethod
    def topic(self) -> str:
        """MQTT 토픽 반환"""

    async def collect_loop(self):
        interval = self._device_cfg.get("interval", 30)
        while True:
            try:
                data = await self.read()
                payload = {
                    "deviceId": self.device_id,
                    "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                    **data,
                }
                self.publisher.publish(self.topic(), payload)
            except Exception:
                logger.exception("수집 오류: %s", self.device_id)
            await asyncio.sleep(interval)

    @staticmethod
    def utc_now() -> str:
        return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
