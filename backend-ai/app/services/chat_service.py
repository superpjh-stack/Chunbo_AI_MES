"""
RAG 기반 AI Agent 채팅 서비스.
OpenAI API 키가 없으면 keyword-matching fallback으로 동작한다.
"""
import logging
import os
from uuid import uuid4

logger = logging.getLogger(__name__)


FALLBACK_ANSWERS = {
    ("입고", "계획"):   "입고 계획 등록은 '입고 관리 > 입고 계획 등록' 버튼을 사용하세요. 원자재 ID, 공급처 ID, 예정일, 수량이 필요합니다.",
    ("검수", "절차"):   "입고 검수는 계획 시작 → 실물 확인 → 수량/온도/외관 기록 → PASS/FAIL 결정 순으로 진행됩니다.",
    ("염장",):         "염장 최적화는 'AI 에이전트 > 염장 최적화 추천' 탭에서 원자재 종류와 수량을 입력하면 권장값을 제공합니다.",
    ("재고",):         "재고 현황은 '재고 관리' 메뉴에서 원자재/완제품을 구분하여 확인할 수 있습니다.",
    ("출하",):         "출하 계획 등록은 '출하 관리' 메뉴에서 거래처 ID, 예정일, LOT 번호를 입력해 등록합니다.",
    ("lot", "추적"):   "LOT 추적은 '입고 관리 > LOT 목록'에서 원하는 LOT의 '추적' 버튼을 클릭하세요.",
    ("haccp",):        "천보수산은 HACCP 인증 공정을 운영합니다. CCP는 염장 공정(염도·시간)과 금속검출 공정입니다.",
    ("온도",):         "냉동 보관 기준: -18°C 이하 / 냉장 보관: 0~4°C / 염장 진행: 4°C 이하 냉장창고 권장.",
    ("굴비",):         "굴비 기준 염도: 18~22%, 염장 시간: 48~72시간 (크기·수분에 따라 달라집니다).",
}


class ChatService:
    def __init__(self):
        self._use_llm = bool(os.getenv("OPENAI_API_KEY", "").strip())

    async def query(self, req) -> dict:
        session_id = req.session_id or str(uuid4())
        message = req.message.lower()

        if self._use_llm:
            answer = await self._llm_query(req.message, session_id)
        else:
            answer = self._fallback_query(message)

        return {
            "answer": answer,
            "session_id": session_id,
            "sources": [],
        }

    async def _llm_query(self, message: str, session_id: str) -> str:
        try:
            from openai import AsyncOpenAI
            client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))
            resp = await client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": (
                        "당신은 천보수산 MES 시스템 어시스턴트입니다. "
                        "굴비, 조기, 장어, 꽃게 수산물 가공 공정(수매→해동→선별→염장→건조→포장→출하)과 "
                        "HACCP, MES 조작법에 대해 전문적으로 답변하세요. 한국어로 간결하게 답하세요."
                    )},
                    {"role": "user", "content": message},
                ],
                max_tokens=512,
            )
            return resp.choices[0].message.content or "답변을 생성할 수 없습니다."
        except Exception as e:
            logger.warning("LLM 호출 실패, fallback 사용: %s", e)
            return self._fallback_query(message.lower())

    @staticmethod
    def _fallback_query(message: str) -> str:
        for keywords, answer in FALLBACK_ANSWERS.items():
            if all(kw in message for kw in keywords):
                return answer

        return (
            "죄송합니다. 아직 해당 질문에 대한 정확한 답변을 준비 중입니다. "
            "입고·재고·출하·염장 관련 질문을 구체적으로 입력해 주시면 도움드릴 수 있습니다. "
            "예: '굴비 염장 기준은?', '재고 조정 방법은?'"
        )
