"""금속검출기 드라이버 (RS-485)"""
import logging
from collector.devices.base_device import BaseDevice

logger = logging.getLogger(__name__)


class MetalDetectorDevice(BaseDevice):
    def topic(self) -> str:
        return f"chunbo/metal-detection/{self.device_id}/result"

    async def read(self) -> dict:
        # TODO: 실제 RS-485 통신 구현 (1초 폴링)
        return {
            "status": "NORMAL",        # NORMAL | DETECTED | ERROR
            "passCount": 0,
            "rejectCount": 0,
        }
