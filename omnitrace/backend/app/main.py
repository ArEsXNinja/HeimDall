from fastapi import FastAPI, APIRouter
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.config import settings
from app.database import init_db
from app.core.logger import setup_logging, get_logger

setup_logging()
logger = get_logger("heimdall.main")

from app.services.scheduler import start_scheduler, stop_scheduler

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Starting HeimDall backend...")
    await init_db()
    start_scheduler()
    yield
    # Shutdown
    logger.info("Shutting down HeimDall backend...")
    stop_scheduler()

app = FastAPI(
    title=settings.APP_NAME,
    description="Professional OSINT Investigation Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_router = APIRouter(prefix="/api/v1")

from app.api.v1.investigations import router as investigations_router
from app.api.v1.auth import router as auth_router
from app.api.v1.cases import router as cases_router
from app.api.v1.watchlist import router as watchlist_router
from app.api.v1.bulk import router as bulk_router
from app.api.v1.agent import router as agent_router
from app.api.v1.transforms import router as transforms_router

@api_router.get("/health")
async def health_check():
    return {"status": "ok", "app": settings.APP_NAME}

api_router.include_router(cases_router, prefix="/cases")
api_router.include_router(investigations_router, prefix="/investigations")
api_router.include_router(auth_router, prefix="/auth")
api_router.include_router(watchlist_router, prefix="/watchlist")
api_router.include_router(bulk_router, prefix="/bulk")
api_router.include_router(agent_router, prefix="/agent")
api_router.include_router(transforms_router, prefix="/transforms")

app.include_router(api_router)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=settings.DEBUG)
