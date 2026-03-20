from fastapi import APIRouter
from app.models.model_manager import ModelManager

router = APIRouter()

@router.get("")
def health():
    manager = ModelManager.get()
    return {
        "status": "ok",
        "model_loaded": manager.ready,
        "img_size": manager.img_size,
        "gradcam_layer": manager.gradcam_layer,
    }
