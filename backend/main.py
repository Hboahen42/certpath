from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import ai_key, chat, me, recommendations
from app.core.config import get_settings
from app.core.crypto import get_key_cipher


async def validation_error(_request: Request, error: RequestValidationError) -> JSONResponse:
    """422 without FastAPI's default `input` echo: request bodies can carry a student's API key."""
    fields = sorted({".".join(str(part) for part in item.get("loc", ()) if part != "body") for item in error.errors()})
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={"detail": {"kind": "invalid_request", "fields": [field for field in fields if field]}},
    )


def create_app() -> FastAPI:
    """Builds the API. Reads settings (and the key-encryption keys) at startup, so a missing or invalid variable stops
    the server with a clear error instead of failing on the first request."""
    settings = get_settings()
    get_key_cipher()
    app = FastAPI(title="CertPath API")
    # The browser sends the Supabase access token as a Bearer header; no cookies, so no credentials mode.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.allowed_origins),
        allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )
    app.add_exception_handler(RequestValidationError, validation_error)

    @app.get("/health")
    def health_check():
        return {"status": "ok", "app": "CertPath"}

    app.include_router(me.router)
    app.include_router(ai_key.router)
    app.include_router(recommendations.router)
    app.include_router(chat.router)
    return app


app = create_app()
