from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()


class DailyBriefingResponse(BaseModel):
    date: str
    summary: str
    incoming: dict
    production: dict
    quality: dict
    shipment: dict
    anomalies: list[dict]
    recommendations: list[str]


@router.get("/daily-briefing", response_model=DailyBriefingResponse)
async def daily_briefing(date: str | None = None):
    """일일 공정 브리핑 자동 생성"""
    from app.services.briefing_service import BriefingService
    return await BriefingService().generate(date)
