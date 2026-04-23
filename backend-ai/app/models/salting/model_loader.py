"""
SaltingModelLoader — 염장 최적화 AI 모델 로더.
학습 데이터가 없는 초기 단계에서는 rule-based fallback을 반환한다.
실제 XGBoost 모델 파일(.json)이 MODEL_PATH에 존재하면 자동으로 로드된다.
"""
import logging
import os
from pathlib import Path

logger = logging.getLogger(__name__)

MODEL_PATH = Path(__file__).parent / "salting_model.json"


class SaltingModelLoader:
    _instance: "SaltingModelLoader | None" = None
    _model = None
    _scaler = None
    _is_ml_model = False

    def __init__(self):
        self._load()

    @classmethod
    def get_instance(cls) -> "SaltingModelLoader":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def _load(self):
        if MODEL_PATH.exists():
            try:
                import xgboost as xgb
                self._model = xgb.Booster()
                self._model.load_model(str(MODEL_PATH))
                self._is_ml_model = True
                logger.info("XGBoost 염장 모델 로드 완료: %s", MODEL_PATH)
            except Exception as e:
                logger.warning("XGBoost 모델 로드 실패, rule-based 사용: %s", e)
        else:
            logger.info("학습 모델 없음 → rule-based 기준값 사용")

    def predict(self, product_type: str, size_grade: str,
                moisture_pct: float, ambient_temp: float) -> dict:
        """염장 파라미터 예측. 모델 미존재 시 기준서 값 반환."""
        if self._is_ml_model and self._model:
            return self._predict_ml(product_type, size_grade, moisture_pct, ambient_temp)
        return self._rule_based(product_type, size_grade, moisture_pct, ambient_temp)

    def _predict_ml(self, product_type, size_grade, moisture_pct, ambient_temp) -> dict:
        import xgboost as xgb
        import numpy as np
        product_map = {"굴비": 0, "조기": 1, "장어": 2, "꽃게": 3}
        size_map = {"소": 0, "중": 1, "대": 2}
        X = xgb.DMatrix(
            [[product_map.get(product_type, 0), size_map.get(size_grade, 1),
              moisture_pct, ambient_temp]]
        )
        preds = self._model.predict(X)
        return {
            "salinity_pct": float(preds[0]),
            "duration_hours": float(preds[1]) if len(preds) > 1 else 72.0,
            "confidence": 0.88,
            "source": "ml",
        }

    @staticmethod
    def _rule_based(product_type: str, size_grade: str,
                    moisture_pct: float, ambient_temp: float) -> dict:
        """HACCP 공정 기준서 기반 rule table."""
        table = {
            ("굴비", "소"): (18.0, 48),
            ("굴비", "중"): (20.0, 60),
            ("굴비", "대"): (22.0, 72),
            ("조기", "소"): (16.0, 36),
            ("조기", "중"): (18.0, 48),
            ("조기", "대"): (20.0, 60),
            ("장어", "소"): (14.0, 24),
            ("장어", "중"): (16.0, 36),
            ("장어", "대"): (18.0, 48),
            ("꽃게", "소"): (12.0, 18),
            ("꽃게", "중"): (14.0, 24),
            ("꽃게", "대"): (16.0, 30),
        }
        salinity, duration = table.get((product_type, size_grade), (20.0, 60))

        # 온도 보정: 기온 5°C 상승마다 염도 +1%, 시간 -5%
        temp_delta = max(0.0, (ambient_temp - 15.0) / 5.0)
        salinity = round(salinity + temp_delta, 1)
        duration = round(duration * (1 - 0.05 * temp_delta))

        # 수분 보정: 수분 70% 초과 시 염도 +2%
        if moisture_pct > 70:
            salinity = round(salinity + 2.0, 1)

        return {
            "salinity_pct": salinity,
            "duration_hours": float(duration),
            "confidence": 0.75,
            "source": "rule-based",
        }
