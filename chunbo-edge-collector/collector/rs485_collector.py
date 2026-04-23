import logging
import threading
import time
from typing import Optional

from pymodbus.client import ModbusSerialClient
from pymodbus.exceptions import ModbusException

from processor.alarm_detector import AlarmDetector
from processor.data_normalizer import DataNormalizer

logger = logging.getLogger(__name__)


class RS485Collector:
    def __init__(
        self,
        config: dict,
        normalizer: DataNormalizer,
        alarm_detector: AlarmDetector,
        on_data_callback,
    ):
        rs_cfg = config["rs485"]
        self._normalizer = normalizer
        self._alarm_detector = alarm_detector
        self._on_data = on_data_callback
        self._devices = rs_cfg["devices"]
        self._client = ModbusSerialClient(
            port=rs_cfg["port"],
            baudrate=rs_cfg["baudrate"],
            bytesize=rs_cfg["bytesize"],
            parity=rs_cfg["parity"],
            stopbits=rs_cfg["stopbits"],
            timeout=rs_cfg["timeout"],
        )
        self._running = False
        self._threads: list[threading.Thread] = []
        self._lock = threading.Lock()  # Modbus 직렬 통신은 단일 버스 공유

    def start(self):
        if not self._client.connect():
            raise ConnectionError(f"RS-485 포트 연결 실패")
        logger.info("RS-485 연결 성공")
        self._running = True
        for device in self._devices:
            t = threading.Thread(
                target=self._poll_device,
                args=(device,),
                name=f"rs485-{device['id']}",
                daemon=True,
            )
            t.start()
            self._threads.append(t)

    def stop(self):
        self._running = False
        for t in self._threads:
            t.join(timeout=5)
        self._client.close()
        logger.info("RS-485 수집 종료")

    def _poll_device(self, device: dict):
        device_type = device["type"]
        interval = device["interval"]
        prev_metal_status = None

        while self._running:
            try:
                if device_type == "temperature_controller":
                    self._collect_temperature(device)
                elif device_type == "metal_detector":
                    prev_metal_status = self._collect_metal_detector(device, prev_metal_status)
            except Exception:
                logger.exception("RS-485 수집 오류: device=%s", device["id"])
            time.sleep(interval)

    def _collect_temperature(self, device: dict):
        regs = device["registers"]
        slave = device["slave_id"]

        raw_temp = self._read_register(slave, regs["temperature"])
        raw_setpoint = self._read_register(slave, regs["setpoint"])
        raw_alarm = self._read_register(slave, regs["alarm"])

        payload = self._normalizer.temperature(device, raw_temp, raw_setpoint, raw_alarm)
        alarm = self._alarm_detector.check_temperature(payload)

        topic = f"chunbo/edge/temperature/{device['id']}"
        self._on_data(topic, payload, qos=1)

        if alarm:
            self._publish_alarm(alarm)

    def _collect_metal_detector(self, device: dict, prev_status: Optional[str]) -> Optional[str]:
        regs = device["registers"]
        slave = device["slave_id"]

        raw_status = self._read_register(slave, regs["status"])
        pass_count = self._read_register(slave, regs["pass_count"])
        reject_count = self._read_register(slave, regs["reject_count"])

        payload = self._normalizer.metal_detector(device, raw_status, pass_count, reject_count)
        current_status = payload["status"]

        # 이벤트 기반: 상태 변화 발생 시에만 발행 (또는 METAL_DETECTED는 항상 발행)
        if current_status != prev_status or current_status == "METAL_DETECTED":
            topic = f"chunbo/edge/metaldetector/{device['id']}"
            self._on_data(topic, payload, qos=1)
            alarm = self._alarm_detector.check_metal_detector(payload)
            if alarm:
                self._publish_alarm(alarm)

        return current_status

    def _read_register(self, slave_id: int, register_addr: int) -> Optional[int]:
        with self._lock:
            try:
                result = self._client.read_holding_registers(register_addr, count=1, slave=slave_id)
                if result.isError():
                    logger.warning("Modbus 읽기 오류: slave=%d, reg=0x%04X", slave_id, register_addr)
                    return None
                return result.registers[0]
            except ModbusException:
                logger.warning("Modbus 예외: slave=%d, reg=0x%04X", slave_id, register_addr)
                return None

    def _publish_alarm(self, alarm):
        from dataclasses import asdict
        topic = f"chunbo/edge/alarm/{alarm.device_id}"
        self._on_data(topic, asdict(alarm), qos=1)
