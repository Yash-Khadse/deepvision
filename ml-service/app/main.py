from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import predict, health
import os

app = FastAPI(
    title="DeepVision ML Service",
    description="CNN-based deepfake detection with Grad-CAM explainability",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/health", tags=["health"])
app.include_router(predict.router, prefix="/api", tags=["predict"])
