"""
천보수산 Edge Collector — 현장 설비 데이터 수집기
RS-485 (온도조절기×3, 금속검출기) + OPC-UA (열성형 포장기)
"""
import asyncio
import logging
import signal
import yaml
from pathlib import Path

from collector.publishers.mqtt_publisher import MQTTPublisher
from collector.devices.freezer import FreezerDevice
from collector.devices.metal_detector import MetalDetectorDevice
from collector.devices.packaging_machine import PackagingMachineDevice

logger = logging.getLogger(__name__)


def load_config() -> dict:
    cfg_path = Path(__file__).parent.parent / "config.yaml"
    with open(cfg_path, encoding="utf-8") as f:
        return yaml.safe_load(f)


async def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
    config = load_config()

    publisher = MQTTPublisher(config)
    publisher.connect()

    # 설비 드라이버 초기화
    devices = [
        FreezerDevice("temp-freezer-1", config, publisher),
        FreezerDevice("temp-freezer-2", config, publisher),
        FreezerDevice("temp-quickfreeze", config, publisher),
        MetalDetectorDevice("metal-detector-01", config, publisher),
        PackagingMachineDevice("packaging-machine-01", config, publisher),
    ]

    # 모든 설비 수집 루프 병렬 실행
    tasks = [asyncio.create_task(device.collect_loop()) for device in devices]
    logger.info("Edge Collector 시작 — 설비 %d대 수집 중", len(devices))

    loop = asyncio.get_event_loop()
    loop.add_signal_handler(signal.SIGTERM, lambda: [t.cancel() for t in tasks])

    try:
        await asyncio.gather(*tasks)
    except asyncio.CancelledError:
        logger.info("Edge Collector 종료")
    finally:
        publisher.disconnect()


if __name__ == "__main__":
    asyncio.run(main())
