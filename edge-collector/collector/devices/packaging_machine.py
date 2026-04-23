"""열성형 포장기 드라이버 (OPC-UA)"""
import logging
from collector.devices.base_device import BaseDevice

logger = logging.getLogger(__name__)


class PackagingMachineDevice(BaseDevice):
    def topic(self) -> str:
        return f"chunbo/packaging/{self.device_id}/status"

    async def read(self) -> dict:
        # TODO: 실제 OPC-UA 연결 구현
        # node_ids = self._device_cfg["nodes"]
        # async with Client(self.config["opcua"]["server_url"]) as client:
        #     count = await client.get_node(node_ids["packaging_count"]["node_id"]).get_value()
        return {
            "packagingCount": 0,
            "machineStatus": "STOPPED",   # STOPPED | RUNNING | ERROR
            "productionSpeed": 0,
            "faultCode": 0,
        }
