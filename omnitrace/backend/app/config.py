from pydantic_settings import BaseSettings
from functools import lru_cache
import os

class Settings(BaseSettings):
    # App
    APP_NAME: str = "HeimDall"
    APP_ENV: str = "development"
    SECRET_KEY: str = "CHANGE_ME_TO_A_LONG_RANDOM_SECRET_KEY"
    DEBUG: bool = True
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Database (SQLite default)
    DATABASE_URL: str = "sqlite+aiosqlite:///./omnitrace.db"

    # Redis (optional — falls back to in-memory cache if not set)
    REDIS_URL: str = ""

    # Rate Limiting
    RATE_LIMIT_PER_MINUTE: int = 30
    RATE_LIMIT_PER_HOUR: int = 200

    # CORS
    ALLOWED_ORIGINS: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    # OSINT API Keys (all optional — modules degrade gracefully)
    HIBP_API_KEY: str = ""
    HUNTER_API_KEY: str = ""
    SHODAN_API_KEY: str = ""
    VIRUSTOTAL_API_KEY: str = ""
    GOOGLE_CSE_API_KEY: str = ""
    GOOGLE_CSE_ID: str = ""
    NUMVERIFY_API_KEY: str = ""
    IPINFO_TOKEN: str = ""
    TINEYE_API_KEY: str = ""

    # AI
    GEMINI_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"

    # Upload directory
    UPLOAD_DIR: str = "./uploads"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
