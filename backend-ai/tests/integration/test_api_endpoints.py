"""
연동 테스트: backend-ai FastAPI 엔드포인트 검증.
서버 기동 없이 TestClient로 실행 가능.
"""
import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_salting_recommend():
    r = client.post("/api/v1/salting/recommend", json={
        "product_type": "굴비",
        "size_grade": "중",
        "moisture_pct": 65.0,
        "origin": "영광",
        "ambient_temp": 18.0,
    })
    assert r.status_code == 200
    data = r.json()
    assert "recommended_salinity_pct" in data
    assert "recommended_duration_hours" in data
    assert "confidence_score" in data
    assert 0 < data["recommended_salinity_pct"] < 50
    assert data["recommended_duration_hours"] > 0


def test_chat():
    r = client.post("/api/v1/ai/chat", json={
        "message": "굴비 염장 기준은?",
        "session_id": "test-session-001",
    })
    assert r.status_code == 200
    data = r.json()
    assert "answer" in data
    assert len(data["answer"]) > 0


def test_daily_briefing():
    r = client.get("/api/v1/ai/daily-briefing", params={"date": "2026-04-21"})
    assert r.status_code == 200
    data = r.json()
    assert data["date"] == "2026-04-21"
    assert "incoming" in data
    assert "shipment" in data
