from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.logging import setup_logging
from app.api.v1.router import api_router

# Thin compatibility router — maps the URL scheme the MES backend uses:
#   POST /v1/chat              → chat endpoint
#   POST /v1/salting/recommend → salting endpoint
from fastapi import APIRouter
from app.api.v1.endpoints import chat as _chat_ep
from app.api.v1.endpoints import salting as _salting_ep

compat_router = APIRouter()
compat_router.include_router(_chat_ep.router, prefix="", tags=["AI Agent (compat)"])
compat_router.include_router(_salting_ep.router, prefix="/salting", tags=["염장AI (compat)"])

setup_logging()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: 모델 워밍업
    from app.models.salting.model_loader import SaltingModelLoader
    SaltingModelLoader.get_instance()
    yield
    # Shutdown


app = FastAPI(
    title="천보수산 AI API",
    description="염장최적화 AI + RAG Agent 서비스",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Primary router: /api/v1/ai/chat, /api/v1/salting/recommend, etc.
app.include_router(api_router, prefix="/api/v1")

# Compatibility router: /v1/chat, /v1/salting/recommend
# This matches the hardcoded URLs in backend/src/controllers/ai.controller.js
app.include_router(compat_router, prefix="/v1")


@app.get("/health")
def health():
    return {"status": "ok", "service": "chunbo-ai"}
