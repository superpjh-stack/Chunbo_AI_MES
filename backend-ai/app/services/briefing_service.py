"""일일 공정 브리핑 자동 생성 서비스."""
from datetime import date as _date


class BriefingService:
    async def generate(self, target_date: str | None = None) -> dict:
        today = target_date or str(_date.today())
        return {
            "date": today,
            "summary": f"{today} 공장 운영 현황 브리핑입니다. (DB 연동 후 실데이터로 교체 예정)",
            "incoming": {
                "planned": 0,
                "completed": 0,
                "totalQtyKg": 0.0,
            },
            "production": {
                "activeLots": 0,
                "saltingLots": 0,
                "dryingLots": 0,
            },
            "quality": {
                "passRate": 100.0,
                "failCount": 0,
                "pendingInspections": 0,
            },
            "shipment": {
                "plannedToday": 0,
                "completed": 0,
                "totalQtyKg": 0.0,
            },
            "anomalies": [],
            "recommendations": [
                "현재 DB 연동 전 상태입니다. Docker Compose 기동 후 실데이터가 반영됩니다.",
            ],
        }
