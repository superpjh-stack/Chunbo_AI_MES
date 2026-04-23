"""염장 최적화 추천 서비스."""
from app.models.salting.model_loader import SaltingModelLoader


class SaltingService:
    def __init__(self):
        self._loader = SaltingModelLoader.get_instance()

    async def recommend(self, req) -> dict:
        result = self._loader.predict(
            product_type=req.product_type,
            size_grade=req.size_grade,
            moisture_pct=req.moisture_pct,
            ambient_temp=req.ambient_temp,
        )

        salinity = result["salinity_pct"]
        duration = result["duration_hours"]
        confidence = result["confidence"]

        salt_kg = round(salinity / 100 * 10, 2)
        grade = "상" if confidence >= 0.85 else ("중" if confidence >= 0.70 else "하")

        notes_parts = [
            f"{'XGBoost 모델' if result['source'] == 'ml' else 'HACCP 기준서'} 기반 추천.",
            f"원산지 {req.origin} / 수분 {req.moisture_pct}% / 기온 {req.ambient_temp}°C 반영.",
        ]
        if req.ambient_temp > 25:
            notes_parts.append("⚠️ 고온 환경: 냉장 창고(4°C 이하)에서 진행 권장.")

        return {
            "recommended_salinity_pct": salinity,
            "recommended_duration_hours": duration,
            "salt_ratio": f"원료 10kg당 소금 {salt_kg}kg",
            "expected_grade": grade,
            "confidence_score": confidence,
            "notes": " ".join(notes_parts),
        }
