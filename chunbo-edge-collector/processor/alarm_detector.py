import logging
from dataclasses import dataclass
from typing import Optional

logger = logging.getLogger(__name__)


@dataclass
class AlarmEvent:
    device_id: str
    alarm_type: str
    severity: str          # "WARNING" | "CRITICAL"
    description: str
    value: Optional[float]
    threshold: Optional[float]
    timestamp: str


class AlarmDetector:
    def __init__(self, config: dict, on_alarm_callback=None):
        alarm_cfg = config["alarm"]["temperature"]
        self._temp_min = alarm_cfg["min"]
        self._temp_max = alarm_cfg["max"]
        self._deviation = alarm_cfg["deviation_threshold"]
        self._on_alarm = on_alarm_callback

    def check_temperature(self, payload: dict) -> Optional[AlarmEvent]:
        temp = payload.get("temperature")
        setpoint = payload.get("setpoint")
        device_id = payload.get("deviceId", "unknown")

        if temp is None:
            return self._emit(AlarmEvent(
                device_id=device_id,
                alarm_type="NO_DATA",
                severity="WARNING",
                description="온도 센서 응답 없음",
                value=None,
                threshold=None,
                timestamp=payload["timestamp"],
            ))

        # 물리 범위 이탈
        if not (self._temp_min <= temp <= self._temp_max):
            return self._emit(AlarmEvent(
                device_id=device_id,
                alarm_type="OUT_OF_RANGE",
                severity="CRITICAL",
                description=f"온도 범위 초과: {temp}℃ (허용범위 {self._temp_min}~{self._temp_max}℃)",
                value=temp,
                threshold=self._temp_max if temp > self._temp_max else self._temp_min,
                timestamp=payload["timestamp"],
            ))

        # 설정값 이탈
        if setpoint is not None and abs(temp - setpoint) > self._deviation:
            return self._emit(AlarmEvent(
                device_id=device_id,
                alarm_type="DEVIATION",
                severity="WARNING",
                description=f"온도 이탈: 현재 {temp}℃, 설정 {setpoint}℃ (편차 허용 ±{self._deviation}℃)",
                value=temp,
                threshold=setpoint,
                timestamp=payload["timestamp"],
            ))

        # 설비 알람 비트
        alarm_bits = payload.get("alarmBits", 0)
        if alarm_bits:
            return self._emit(AlarmEvent(
                device_id=device_id,
                alarm_type="DEVICE_ALARM",
                severity="CRITICAL",
                description=f"온도조절기 알람 발생: bits=0x{alarm_bits:04X}",
                value=None,
                threshold=None,
                timestamp=payload["timestamp"],
            ))

        return None

    def check_metal_detector(self, payload: dict) -> Optional[AlarmEvent]:
        status = payload.get("status")
        if status == "METAL_DETECTED":
            return self._emit(AlarmEvent(
                device_id=payload.get("deviceId", "unknown"),
                alarm_type="METAL_DETECTED",
                severity="CRITICAL",
                description="금속 이물 검출",
                value=None,
                threshold=None,
                timestamp=payload["timestamp"],
            ))
        if status == "DEVICE_ERROR":
            return self._emit(AlarmEvent(
                device_id=payload.get("deviceId", "unknown"),
                alarm_type="DEVICE_ERROR",
                severity="WARNING",
                description="금속검출기 장치 이상",
                value=None,
                threshold=None,
                timestamp=payload["timestamp"],
            ))
        return None

    def _emit(self, event: AlarmEvent) -> AlarmEvent:
        logger.warning("[ALARM] %s / %s: %s", event.device_id, event.alarm_type, event.description)
        if self._on_alarm:
            self._on_alarm(event)
        return event
