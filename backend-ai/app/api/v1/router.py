from fastapi import APIRouter
from app.api.v1.endpoints import salting, chat, briefing

api_router = APIRouter()
api_router.include_router(salting.router, prefix="/salting", tags=["염장AI"])
api_router.include_router(chat.router, prefix="/ai", tags=["AI Agent"])
api_router.include_router(briefing.router, prefix="/ai", tags=["브리핑"])
