"""
Singleton model loader.
Supports both .keras (recommended) and legacy .h5 formats.
Handles BGR->RGB conversion at inference time.
"""
import os
import json
import logging
from pathlib import Path

import cv2
import numpy as np
import tensorflow as tf
from tensorflow import keras

import traceback
logger = logging.getLogger(__name__)

@keras.utils.register_keras_serializable(package="Custom")
class TrueDivide(keras.layers.Layer):
    def __init__(self, **kwargs):
        super().__init__(**kwargs)
    
    def __call__(self, *args, **kwargs):
        # Keras 3 is strict: Only tensors can be positional arguments.
        # If we have (x, 127.5), we must pass 127.5 as a keyword.
        if len(args) == 2:
            return super().__call__(args[0], y=args[1], **kwargs)
        return super().__call__(*args, **kwargs)

    def call(self, x, y=None):
        if y is not None:
            # Use keras.ops for best compatibility
            return keras.ops.divide(x, y)
        if isinstance(x, (list, tuple)):
            return keras.ops.divide(x[0], x[1])
        return x

    def get_config(self):
        return super().get_config()

IMG_SIZE      = (96, 96)
GRADCAM_LAYER = "Conv_1"          # MobileNetV2 default; overridden by metadata
MODEL_PATH    = os.getenv("MODEL_PATH", "weights/deepvision_cnn.keras")


class ModelManager:
    _instance = None

    def __init__(self):
        self.model         = None
        self.gradcam_model = None
        self.img_size      = IMG_SIZE
        self.gradcam_layer = GRADCAM_LAYER
        self._load()

    @classmethod
    def get(cls) -> "ModelManager":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def _find_model_file(self) -> Path | None:
        """
        Try MODEL_PATH first, then fall back to checking both
        .keras and .h5 extensions so either format works.
        """
        candidates = [
            Path(MODEL_PATH),
            Path(MODEL_PATH).with_suffix(".keras"),
            Path(MODEL_PATH).with_suffix(".h5"),
            Path("weights/deepvision_cnn.keras"),
            Path("weights/deepvision_cnn.h5"),
        ]
        for p in candidates:
            if p.exists():
                return p
        return None

    def _load(self):
        path = self._find_model_file()
        if path is None:
            logger.warning(
                "No model weights found. Checked: weights/deepvision_cnn.keras "
                "and weights/deepvision_cnn.h5 — run training first."
            )
            return

        # Load metadata
        meta_path = path.with_suffix(".json")
        if not meta_path.exists():
            # Also try the sibling .json regardless of extension
            meta_path = path.parent / "deepvision_cnn.json"
        if meta_path.exists():
            with open(meta_path) as f:
                meta = json.load(f)
            self.img_size      = tuple(meta.get("img_size", IMG_SIZE))
            self.gradcam_layer = meta.get("gradcam_layer", GRADCAM_LAYER)
        
        logger.info(f"Loading model from {path} (singleton instance initialization)")
        logger.info(f"Model parameters: img_size={self.img_size}, gradcam={self.gradcam_layer}")

        try:
            # Fix for Keras 3 loading error: "Unknown layer: 'TrueDivide'"
            # Use the top-level TrueDivide class
            custom_objects = {"TrueDivide": TrueDivide}
            self.model = keras.models.load_model(str(path), custom_objects=custom_objects)
        except Exception as e:
            logger.error(f"Failed to load model: {e}")
            logger.error(traceback.format_exc())
            logger.error(
                "If you trained with Colab, make sure you saved as .keras format "
                "(model.save('weights/deepvision_cnn.keras')) and downloaded that file."
            )
            return

        # Build Grad-CAM sub-model
        try:
            # Find the layer recursively
            def find_layer(m, name):
                try: return m.get_layer(name)
                except ValueError:
                    for l in m.layers:
                        if isinstance(l, keras.Model):
                            try: return find_layer(l, name)
                            except ValueError: pass
                    raise ValueError(name)

            target_layer = find_layer(self.model, self.gradcam_layer)
            self.gradcam_model = keras.Model(
                inputs=self.model.inputs,
                outputs=[target_layer.output, self.model.output],
            )
        except ValueError:
            logger.warning(f"Grad-CAM layer '{self.gradcam_layer}' not found — heatmaps disabled.")
            self.gradcam_model = None

        logger.info("Model loaded successfully.")

    @property
    def ready(self) -> bool:
        return self.model is not None

    def preprocess(self, img_bgr: np.ndarray) -> np.ndarray:
        """Convert BGR->RGB, resize, normalise to [0,1], add batch dim."""
        img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
        resized = cv2.resize(img_rgb, self.img_size).astype("float32") / 255.0
        return np.expand_dims(resized, axis=0)
