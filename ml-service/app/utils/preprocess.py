"""
Preprocessing utilities: face detection, video frame extraction.
All functions return BGR arrays (OpenCV native).
BGR→RGB conversion happens in model_manager.preprocess().
"""
import tempfile
from pathlib import Path

import cv2
import numpy as np

face_cascade = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
)


def detect_face(img_bgr: np.ndarray, margin: float = 0.2) -> np.ndarray:
    """
    Detect and return the largest face crop (BGR).
    Falls back to the full image if no face is detected.
    """
    gray  = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(
        gray, scaleFactor=1.1, minNeighbors=5, minSize=(48, 48)
    )
    if len(faces) == 0:
        return img_bgr   # no face found — return full image

    x, y, w, h = sorted(faces, key=lambda f: f[2] * f[3], reverse=True)[0]
    m  = int(min(w, h) * margin)
    x1 = max(0, x - m);        y1 = max(0, y - m)
    x2 = min(img_bgr.shape[1], x + w + m)
    y2 = min(img_bgr.shape[0], y + h + m)
    return img_bgr[y1:y2, x1:x2]


def load_image_bytes(data: bytes) -> np.ndarray | None:
    """Decode raw image bytes to a BGR ndarray."""
    arr = np.frombuffer(data, dtype=np.uint8)
    return cv2.imdecode(arr, cv2.IMREAD_COLOR)


def extract_representative_frames(video_bytes: bytes, n_frames: int = 16) -> list[np.ndarray]:
    """Write video bytes to a temp file and extract n evenly-spaced BGR frames."""
    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tmp:
        tmp.write(video_bytes)
        tmp_path = tmp.name

    cap   = cv2.VideoCapture(tmp_path)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    frames = []

    if total > 0:
        indices = np.linspace(0, total - 1, min(n_frames, total), dtype=int)
        for idx in indices:
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
            ret, frame = cap.read()
            if ret:
                frames.append(frame)

    cap.release()
    Path(tmp_path).unlink(missing_ok=True)
    return frames
