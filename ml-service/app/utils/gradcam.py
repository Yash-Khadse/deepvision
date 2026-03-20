"""
Grad-CAM implementation for DeepVision.
Produces a heatmap overlay on the original BGR face crop.

IMPORTANT: model_manager.preprocess() converts BGR→RGB before inference.
           Grad-CAM works in the RGB space and the overlay is applied back
           onto the original BGR image for OpenCV rendering / encoding.
"""
import base64

import cv2
import numpy as np
import tensorflow as tf


def compute_gradcam(
    gradcam_model,
    preprocessed_input: np.ndarray,   # (1, H, W, 3) float32 RGB in [0,1]
    original_face_bgr: np.ndarray,     # (H, W, 3) uint8 BGR
) -> tuple[np.ndarray, str]:
    """
    Returns:
        heatmap_overlay : (H, W, 3) uint8 BGR with heatmap blended in
        heatmap_b64     : base64-encoded PNG string of the overlay
    """
    with tf.GradientTape() as tape:
        conv_outputs, predictions = gradcam_model(preprocessed_input, training=False)
        # Gradient w.r.t. the fake-detection score (1 - real_prob)
        loss = 1.0 - predictions[:, 0]

    grads        = tape.gradient(loss, conv_outputs)        # (1, h, w, C)
    pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))    # (C,)
    conv_out     = conv_outputs[0]                          # (h, w, C)

    heatmap = conv_out @ pooled_grads[..., tf.newaxis]      # (h, w, 1)
    heatmap = tf.squeeze(heatmap)
    heatmap = tf.maximum(heatmap, 0) / (tf.math.reduce_max(heatmap) + 1e-8)
    heatmap = heatmap.numpy()

    # Resize to original face dimensions
    h, w        = original_face_bgr.shape[:2]
    heatmap_u8  = np.uint8(255 * cv2.resize(heatmap, (w, h)))
    colored     = cv2.applyColorMap(heatmap_u8, cv2.COLORMAP_JET)

    # Blend with original BGR image
    overlay = cv2.addWeighted(original_face_bgr, 0.55, colored, 0.45, 0)

    _, buf      = cv2.imencode(".png", overlay)
    heatmap_b64 = base64.b64encode(buf).decode("utf-8")

    return overlay, heatmap_b64


def encode_image_b64(img_bgr: np.ndarray) -> str:
    """Encode a BGR ndarray as a base64 PNG string."""
    _, buf = cv2.imencode(".png", img_bgr)
    return base64.b64encode(buf).decode("utf-8")
