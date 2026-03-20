"""
/api/predict  — accepts image or video, returns deepfake classification + Grad-CAM heatmap.
/api/predict/batch — accepts multiple images.
"""
import time
from typing import Annotated

import numpy as np
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from app.models.model_manager import ModelManager
from app.utils.gradcam import compute_gradcam, encode_image_b64
from app.utils.preprocess import (
    detect_face,
    extract_representative_frames,
    load_image_bytes,
)

router = APIRouter()

IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/bmp"}
VIDEO_TYPES = {"video/mp4", "video/avi", "video/quicktime", "video/x-matroska", "video/webm"}
MAX_FILE_MB = 50


def _predict_face(manager: ModelManager, face_bgr: np.ndarray) -> dict:
    """Run inference + Grad-CAM on a single face crop."""
    preprocessed = manager.preprocess(face_bgr)
    heatmap_b64 = None
    if manager.gradcam_model is not None:
        try:
             _, heatmap_b64 = compute_gradcam(manager.gradcam_model, preprocessed, face_bgr)
        except Exception as e:
             import logging
             logging.getLogger(__name__).warning(f"Grad-CAM computation failed: {e}")
    
    confidence = float(manager.model.predict(preprocessed, verbose=0)[0][0])
    label = "real" if confidence >= 0.5 else "fake"
    face_b64 = encode_image_b64(face_bgr)
    return {
        "label": label,
        "confidence": round(confidence if label == "real" else 1 - confidence, 4),
        "real_probability": round(confidence, 4),
        "fake_probability": round(1 - confidence, 4),
        "heatmap_b64": heatmap_b64,
        "face_b64": face_b64,
    }


@router.post("/predict")
async def predict(file: Annotated[UploadFile, File(description="Image or video file")]):
    """Analyse a single image or video for deepfake content."""
    t0 = time.perf_counter()
    manager = ModelManager.get()

    if not manager.ready:
        raise HTTPException(503, "Model not loaded. Train the model first.")

    content_type = file.content_type or ""
    data = await file.read()

    if len(data) > MAX_FILE_MB * 1024 * 1024:
        raise HTTPException(413, f"File exceeds {MAX_FILE_MB} MB limit.")

    # ── Image ────────────────────────────────────────────────────────────────
    if content_type in IMAGE_TYPES or content_type.startswith("image/"):
        img = load_image_bytes(data)
        if img is None:
            raise HTTPException(422, "Could not decode image.")
        face = detect_face(img)
        result = _predict_face(manager, face)
        result["media_type"] = "image"
        result["inference_ms"] = round((time.perf_counter() - t0) * 1000, 1)
        return JSONResponse(result)

    # ── Video ────────────────────────────────────────────────────────────────
    elif content_type in VIDEO_TYPES or content_type.startswith("video/"):
        frames = extract_representative_frames(data, n_frames=16)
        if not frames:
            raise HTTPException(422, "No frames extracted from video.")

        frame_results = []
        for frame in frames:
            face = detect_face(frame)
            r = _predict_face(manager, face)
            frame_results.append(r)

        # Aggregate: average probabilities across frames
        avg_real = float(np.mean([r["real_probability"] for r in frame_results]))
        avg_fake = float(np.mean([r["fake_probability"] for r in frame_results]))
        label = "real" if avg_real >= 0.5 else "fake"
        confidence = round(avg_real if label == "real" else avg_fake, 4)

        # Return the frame with the highest fake score for the heatmap
        most_suspicious = max(frame_results, key=lambda r: r["fake_probability"])

        return JSONResponse({
            "media_type": "video",
            "label": label,
            "confidence": confidence,
            "real_probability": round(avg_real, 4),
            "fake_probability": round(avg_fake, 4),
            "heatmap_b64": most_suspicious["heatmap_b64"],
            "face_b64": most_suspicious["face_b64"],
            "frame_count": len(frames),
            "frame_results": frame_results,
            "inference_ms": round((time.perf_counter() - t0) * 1000, 1),
        })

    else:
        raise HTTPException(415, f"Unsupported media type: {content_type}")


@router.post("/predict/batch")
async def predict_batch(files: list[UploadFile] = File(...)):
    """Analyse multiple images in a single request (max 10)."""
    if len(files) > 10:
        raise HTTPException(400, "Max 10 files per batch request.")

    manager = ModelManager.get()
    if not manager.ready:
        raise HTTPException(503, "Model not loaded.")

    results = []
    for f in files:
        data = await f.read()
        img = load_image_bytes(data)
        if img is None:
            results.append({"filename": f.filename, "error": "Could not decode image"})
            continue
        face = detect_face(img)
        r = _predict_face(manager, face)
        r["filename"] = f.filename
        results.append(r)

    return JSONResponse({"results": results})
