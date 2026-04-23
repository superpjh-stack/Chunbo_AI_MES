from datetime import datetime, timezone
from typing import Any


class DataNormalizer:
    """
    설비별 원시 데이터를 MQTT 발행 형식으로 정규화.
    - UTC ISO 8601 타임스탬프 통일
    - 단위 변환 (레지스터 raw → 실제값)
    - null/응답없음 처리
    - 메타데이터 첨부
    """

    def __init__(self, edge_id: str, firmware_version: str = ""):
        self._edge_id = edge_id
        self._firmware = firmware_version

    def temperature(
        self,
        device_cfg: dict,
        raw_temp: int | None,
        raw_setpoint: int | None,
        raw_alarm: int | None,
    ) -> dict:
        temp_val = raw_temp / 10.0 if raw_temp is not None else None
        setpoint_val = raw_setpoint / 10.0 if raw_setpoint is not None else None

        return {
            "edgeId": self._edge_id,
            "deviceId": device_cfg["id"],
            "firmwareVersion": self._firmware,
            "zone": device_cfg["zone"],
            "temperature": temp_val,
            "temperatureUnit": "celsius",
            "setpoint": setpoint_val,
            "alarmBits": raw_alarm,
            "status": "NO_DATA" if temp_val is None else "OK",
            "timestamp": self._utc_now(),
        }

    def metal_detector(
        self,
        device_cfg: dict,
        raw_status: int | None,
        pass_count: int | None,
        reject_count: int | None,
    ) -> dict:
        status_map = {0: "NORMAL", 1: "METAL_DETECTED", 2: "DEVICE_ERROR"}
        return {
            "edgeId": self._edge_id,
            "deviceId": device_cfg["id"],
            "firmwareVersion": self._firmware,
            "status": status_map.get(raw_status, "UNKNOWN") if raw_status is not None else "NO_DATA",
            "passCount": pass_count,
            "rejectCount": reject_count,
            "timestamp": self._utc_now(),
        }

    def packaging_machine(
        self,
        device_cfg: dict,
        node_name: str,
        raw_value: Any,
    ) -> dict:
        status_map = {0: "STOPPED", 1: "RUNNING", 2: "ERROR"}

        value = raw_value
        if node_name == "machine_status" and isinstance(raw_value, (int, float)):
            value = status_map.get(int(raw_value), "UNKNOWN")

        return {
            "edgeId": self._edge_id,
            "deviceId": device_cfg["id"],
            "firmwareVersion": self._firmware,
            "nodeName": node_name,
            "value": value,
            "status": "NO_DATA" if raw_value is None else "OK",
            "timestamp": self._utc_now(),
        }

    @staticmethod
    def _utc_now() -> str:
        return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
