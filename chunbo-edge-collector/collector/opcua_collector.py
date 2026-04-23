import asyncio
import logging
import threading
import time
from typing import Any, Optional

from asyncua import Client, ua
from asyncua.common.subscription import SubHandler

from processor.data_normalizer import DataNormalizer

logger = logging.getLogger(__name__)


class _SubscriptionHandler(SubHandler):
    """OPC-UA 데이터 변경 이벤트 핸들러"""

    def __init__(self, node_map: dict, on_data_callback, normalizer: DataNormalizer, device_cfg: dict):
        self._node_map = node_map        # node_id → node_name
        self._on_data = on_data_callback
        self._normalizer = normalizer
        self._device_cfg = device_cfg

    def datachange_notification(self, node, val, data):
        try:
            node_id = node.nodeid.to_string()
            node_name = self._node_map.get(node_id, node_id)
            payload = self._normalizer.packaging_machine(self._device_cfg, node_name, val)
            topic = f"chunbo/edge/packaging/{self._device_cfg['id']}/{node_name}"
            self._on_data(topic, payload, qos=1)
        except Exception:
            logger.exception("OPC-UA 이벤트 처리 오류")


class OPCUACollector:
    def __init__(
        self,
        config: dict,
        normalizer: DataNormalizer,
        on_data_callback,
    ):
        self._cfg = config["opcua"]
        self._normalizer = normalizer
        self._on_data = on_data_callback
        self._running = False
        self._thread: Optional[threading.Thread] = None
        self._loop: Optional[asyncio.AbstractEventLoop] = None

    def start(self):
        self._running = True
        self._thread = threading.Thread(
            target=self._run_async_loop,
            name="opcua-collector",
            daemon=True,
        )
        self._thread.start()
        logger.info("OPC-UA 수집기 시작")

    def stop(self):
        self._running = False
        if self._loop and self._loop.is_running():
            self._loop.call_soon_threadsafe(self._loop.stop)
        if self._thread:
            self._thread.join(timeout=15)
        logger.info("OPC-UA 수집 종료")

    def _run_async_loop(self):
        self._loop = asyncio.new_event_loop()
        asyncio.set_event_loop(self._loop)
        self._loop.run_until_complete(self._collect_all_devices())

    async def _collect_all_devices(self):
        tasks = [
            self._collect_device(device)
            for device in self._cfg["devices"]
        ]
        await asyncio.gather(*tasks)

    async def _collect_device(self, device: dict):
        reconnect_delay = self._cfg["reconnect_delay"]
        while self._running:
            try:
                async with Client(url=self._cfg["server_url"], timeout=self._cfg["timeout"]) as client:
                    logger.info("OPC-UA 연결 성공: %s / 장치=%s", self._cfg["server_url"], device["id"])
                    await self._subscribe_and_poll(client, device)
            except Exception:
                logger.exception("OPC-UA 연결 오류: %s — %d초 후 재연결", device["id"], reconnect_delay)
                await asyncio.sleep(reconnect_delay)

    async def _subscribe_and_poll(self, client: Client, device: dict):
        nodes_cfg = device["nodes"]

        # node_id → node_name 역매핑
        node_map: dict[str, str] = {
            cfg["node_id"]: name for name, cfg in nodes_cfg.items()
        }

        handler = _SubscriptionHandler(node_map, self._on_data, self._normalizer, device)
        subscription = await client.create_subscription(period=1000, handler=handler)

        # 각 노드를 폴링 주기(interval)에 따라 구독 등록
        subscribed_nodes = []
        for node_name, node_cfg in nodes_cfg.items():
            node = client.get_node(node_cfg["node_id"])
            await subscription.subscribe_data_change(node)
            subscribed_nodes.append((node_name, node, node_cfg["interval"]))

        logger.info("OPC-UA 노드 구독 완료: %d개", len(subscribed_nodes))

        # 구독은 이벤트 기반이므로 연결 유지 루프만 실행
        while self._running:
            await asyncio.sleep(5)
            # 주기적 폴링이 필요한 노드는 별도 수집
            for node_name, node, interval in subscribed_nodes:
                try:
                    val = await node.read_value()
                    payload = self._normalizer.packaging_machine(device, node_name, val)
                    topic = f"chunbo/edge/packaging/{device['id']}/{node_name}"
                    self._on_data(topic, payload, qos=1)
                except Exception:
                    logger.warning("OPC-UA 노드 읽기 실패: %s", node_name)

        await subscription.unsubscribe(subscribed_nodes)
        await subscription.delete()
