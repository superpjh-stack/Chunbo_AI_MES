from functools import lru_cache
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # 서버
    PORT: int = 8000
    ENV: str = "development"
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    # DB
    DATABASE_URL: str = "postgresql+asyncpg://postgres@localhost:5432/chunbo_mes"
    INFLUXDB_URL: str = "http://localhost:8086"
    INFLUXDB_TOKEN: str = ""
    INFLUXDB_ORG: str = "chunbo"
    INFLUXDB_BUCKET: str = "chunbo_realtime"

    # AI
    OPENAI_API_KEY: str = ""
    VECTOR_DB_PATH: str = "./chroma_db"

    class Config:
        env_file = ".env"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
