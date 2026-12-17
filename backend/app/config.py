import os
from pathlib import Path
from typing import List
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    """Application configuration loaded from environment variables."""

    APP_NAME: str = "MedPulse Healthcare Analytics API"
    APP_VERSION: str = "1.0.0"

    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "mysql+pymysql://root:@localhost:3306/healthcare_analytics",
    )
    USE_SQLITE_FALLBACK: bool = (
        os.getenv("USE_SQLITE_FALLBACK", "true").strip().lower() == "true"
    )
    SQLITE_PATH: str = str(
        (BASE_DIR / os.getenv("SQLITE_PATH", "./healthcare_analytics.db")).resolve()
    )

    JWT_SECRET_KEY: str = os.getenv(
        "JWT_SECRET_KEY", "medpulse-analytics-dev-secret-change-in-prod-2026"
    )
    JWT_EXPIRE_MINUTES: int = int(os.getenv("JWT_EXPIRE_MINUTES", "720"))

    CORS_ORIGINS: List[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://medplusehealthcare:5173",
        ).split(",")
        if origin.strip()
    ]

    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "").strip()


settings = Settings()
