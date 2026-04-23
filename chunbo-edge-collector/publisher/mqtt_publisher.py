import json
import logging
import ssl
import threading
import time
from typing import Optional

import paho.mqtt.client as mqtt

logger = logging.getLogger(__name__)


class MQTTPublisher:
    def __init__(self, config: dict, on_disconnect_callback=None):
        self._cfg = config["mqtt"]
        self._edge_id = config["edge"]["id"]
        self._firmware = config["edge"].get("firmware_version", "")
        self._client: Optional[mqtt.Client] = None
        self._connected = False
        self._lock = threading.Lock()
        self._on_disconnect_callback = on_disconnect_callback

    def connect(self):
        self._client = mqtt.Client(client_id=self._edge_id, protocol=mqtt.MQTTv5)
        self._client.username_pw_set(self._cfg["username"], self._cfg["password"])

        if self._cfg.get("tls"):
            tls_ctx = ssl.create_default_context(ssl.Purpose.SERVER_AUTH)
            tls_ctx.load_verify_locations(self._cfg["ca_cert"])
            tls_ctx.load_cert_chain(self._cfg["client_cert"], self._cfg["client_key"])
            self._client.tls_set_context(tls_ctx)

        self._client.on_connect = self._on_connect
        self._client.on_disconnect = self._on_disconnect

        # LWT: 비정상 종료 시 Cloud에 알림
        lwt_payload = json.dumps({
            "edgeId": self._edge_id,
            "status": "offline",
            "timestamp": self._utc_now(),
        })
        self._client.will_set("chunbo/edge/status", lwt_payload, qos=1, retain=True)

        self._client.connect(
            self._cfg["host"],
            self._cfg["port"],
            keepalive=self._cfg.get("keepalive", 60),
        )
        self._client.loop_start()
        self._wait_for_connection()

    def _wait_for_connection(self, timeout: float = 15.0):
        deadline = time.monotonic() + timeout
        while not self._connected and time.monotonic() < deadline:
            time.sleep(0.1)
        if not self._connected:
            raise ConnectionError(f"MQTT 브로커 연결 실패: {self._cfg['host']}:{self._cfg['port']}")

    def publish(self, topic: str, payload: dict, qos: int = 1) -> bool:
        with self._lock:
            if not self._connected or self._client is None:
                return False
            try:
                result = self._client.publish(topic, json.dumps(payload), qos=qos)
                return result.rc == mqtt.MQTT_ERR_SUCCESS
            except Exception:
                logger.exception("MQTT 발행 실패: topic=%s", topic)
                return False

    def publish_heartbeat(self):
        payload = {
            "edgeId": self._edge_id,
            "firmware": self._firmware,
            "status": "online",
            "timestamp": self._utc_now(),
        }
        self.publish("chunbo/edge/heartbeat", payload, qos=0)

    def publish_status(self, details: dict):
        payload = {"edgeId": self._edge_id, "firmware": self._firmware, "timestamp": self._utc_now(), **details}
        self.publish("chunbo/edge/status", payload, qos=1)

    def is_connected(self) -> bool:
        return self._connected

    def disconnect(self):
        if self._client:
            self._client.loop_stop()
            self._client.disconnect()

    def _on_connect(self, client, userdata, flags, rc, properties=None):
        if rc == 0:
            self._connected = True
            logger.info("MQTT 브로커 연결 성공")
            self.publish_status({"status": "online"})
        else:
            logger.error("MQTT 연결 실패: rc=%d", rc)

    def _on_disconnect(self, client, userdata, rc, properties=None):
        self._connected = False
        logger.warning("MQTT 연결 끊김: rc=%d", rc)
        if self._on_disconnect_callback:
            self._on_disconnect_callback(rc)

    @staticmethod
    def _utc_now() -> str:
        from datetime import datetime, timezone
        return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
