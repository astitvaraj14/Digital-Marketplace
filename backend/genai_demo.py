"""Standalone FastAPI demo runner for Member 3 (Generative AI) services."""

from contextlib import asynccontextmanager
import os
from dotenv import load_dotenv
from fastapi import FastAPI
from motor.motor_asyncio import AsyncIOMotorClient

try:
    from app.routers import ai_router
except ImportError:
    from backend.app.routers import ai_router

load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
    mongo_url = os.getenv("MONGODB_URL") or os.getenv("MONGO_URI")
    db_name = os.getenv("DATABASE_NAME", "smartcart_db")
    client = None
    if mongo_url:
        client = AsyncIOMotorClient(mongo_url)
        app.mongodb = client[db_name]
    else:
        app.mongodb = None
    yield
    if client is not None:
        client.close()


app = FastAPI(
    title="SmartCart AI - Generative AI Service",
    docs_url="/docs",
    lifespan=lifespan,
)


@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok", "service": "generative-ai"}


app.include_router(ai_router.router)

