from fastapi import APIRouter
from pydantic import BaseModel, Field
from typing import Literal, Any

router = APIRouter()


class SaltingRecommendRequest(BaseModel):
    # New canonical fields
    product_type: str | None = None
    size_grade: Literal["소", "중", "대"] | None = None
    moisture_pct: float | None = Field(default=None, ge=0, le=100, description="수분함량 (%)")
    origin: str | None = None
    ambient_temp: float | None = Field(default=20.0, description="현재 기온 (℃)")

    # Legacy MES backend fields — accepted and mapped internally
    rawMaterialId: Any | None = None
    qty: float | None = None
    unit: str | None = None
    freshness: str | None = None
    initialTemp: float | None = None
    targetProduct: Any | None = None
    season: str | None = None
    humidity: float | None = None

    def to_canonical(self) -> "SaltingRecommendRequest":
        """Map legacy MES fields to canonical service fields when not already set."""
        if self.initialTemp is not None and self.ambient_temp == 20.0:
            self.ambient_temp = self.initialTemp
        if self.product_type is None and self.targetProduct is not None:
            self.product_type = str(self.targetProduct)
        if self.product_type is None:
            self.product_type = "조기"
        if self.size_grade is None:
            self.size_grade = "중"
        if self.moisture_pct is None:
            self.moisture_pct = 70.0
        if self.origin is None:
            self.origin = "국내산"
        return self


class SaltConcentration(BaseModel):
    value: float
    unit: str = "%"
    confidence: float


class TemperatureRec(BaseModel):
    value: float
    unit: str = "°C"
    confidence: float


class DurationRec(BaseModel):
    value: float
    unit: str = "시간"
    confidence: float


class RecommendationDetail(BaseModel):
    saltConcentration: SaltConcentration
    temperature: TemperatureRec
    duration: DurationRec


class SaltingRecommendResponse(BaseModel):
    # Nested structure the MES backend controller reads
    recommendation: RecommendationDetail
    basis: str
    similarCases: list[Any] = []
    warnings: list[str] = []
    generatedAt: str

    # Flat fields kept for direct API callers
    recommended_salinity_pct: float
    recommended_duration_hours: float
    salt_ratio: str
    expected_grade: Literal["상", "중", "하"]
    confidence_score: float
    notes: str


@router.post("/recommend", response_model=SaltingRecommendResponse)
async def recommend_salting(req: SaltingRecommendRequest):
    """염장 최적화 AI 추천 — XGBoost 모델 기반"""
    from app.services.salting_service import SaltingService
    from datetime import datetime, timezone

    canonical = req.to_canonical()
    raw = await SaltingService().recommend(canonical)

    if hasattr(raw, "__dict__"):
        raw = raw.__dict__

    salinity = raw.get("recommended_salinity_pct", 20.0)
    duration = raw.get("recommended_duration_hours", 72.0)
    confidence = raw.get("confidence_score", 0.80)
    notes = raw.get("notes", "")
    salt_ratio = raw.get("salt_ratio", f"소금 {salinity:.0f}%")
    expected_grade = raw.get("expected_grade", "중")

    return SaltingRecommendResponse(
        recommendation=RecommendationDetail(
            saltConcentration=SaltConcentration(
                value=salinity,
                unit="%",
                confidence=confidence,
            ),
            temperature=TemperatureRec(
                value=canonical.ambient_temp if canonical.ambient_temp is not None else 4.0,
                unit="°C",
                confidence=confidence,
            ),
            duration=DurationRec(
                value=duration,
                unit="시간",
                confidence=confidence,
            ),
        ),
        basis=notes or "XGBoost 모델 추천",
        similarCases=[],
        warnings=[],
        generatedAt=datetime.now(timezone.utc).isoformat(),
        recommended_salinity_pct=salinity,
        recommended_duration_hours=duration,
        salt_ratio=salt_ratio,
        expected_grade=expected_grade,
        confidence_score=confidence,
        notes=notes,
    )
