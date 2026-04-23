from fastapi import APIRouter
from pydantic import BaseModel
from typing import Any

router = APIRouter()


class ChatRequest(BaseModel):
    message: str
    session_id: str | None = None
    # MES backend may also send these extra fields — accept and ignore
    sessionId: str | None = None
    userId: str | None = None
    userRole: str | None = None
    mesContext: dict[str, Any] | None = None


class ChatResponse(BaseModel):
    # Fields the MES backend controller reads
    response: str
    sources: list[str] = []
    suggestedActions: list[str] = []
    # Keep original fields so direct callers still work
    answer: str = ""
    session_id: str = ""


@router.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    """RAG 기반 AI Agent 자연어 질의응답"""
    from app.services.chat_service import ChatService

    # Normalise session_id — backend may send camelCase
    if req.sessionId and not req.session_id:
        req.session_id = req.sessionId

    raw = await ChatService().query(req)

    # raw is the service result dict / object; map to unified response
    if hasattr(raw, "__dict__"):
        raw = raw.__dict__

    answer_text = raw.get("answer", raw.get("response", ""))
    sources = raw.get("sources", [])

    return ChatResponse(
        response=answer_text,
        answer=answer_text,
        session_id=raw.get("session_id", req.session_id or ""),
        sources=sources,
        suggestedActions=raw.get("suggestedActions", []),
    )
