from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "ExpoVerse API"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/expoverse"
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]


settings = Settings()
