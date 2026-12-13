
import os
from pydantic import BaseModel


class Settings(BaseModel):
    PROJECT_NAME: str = "SentinelIQ - Intelligent Risk Detection & Analytics System"
    VERSION: str = "2.0.0"
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "sqlite:///./sentineliq.db"
    ).replace("postgres://", "postgresql://", 1)

    SECRET_KEY: str = os.getenv(
        "SECRET_KEY",
        "sentineliq-enterprise-defense-secret-key-2026"
    )

    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    CORS_ORIGINS: list[str] = ["*"]


settings = Settings()
