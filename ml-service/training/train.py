"""
DeepVision — Training Pipeline (CPU + GPU compatible)
======================================================
Datasets:
  1. FaceForensics++ (Kaggle: hungle3401/faceforensics)
  2. DRAGON Deepfake Dataset (Kaggle: dragonshadow/deepfakedataset)

Usage examples
--------------
  # Google Colab / GPU machine (recommended):
  python training/train.py --download --transfer --epochs 20 --batch_size 32 --max_per_class 2000

  # CPU-only machine (~45 min):
  python training/train.py --download --transfer --epochs 20 --batch_size 16 --max_per_class 1000

  # Custom CNN (no pretrained weights):
  python training/train.py --download --epochs 25 --batch_size 16 --max_per_class 1000

Run from the ml-service/ directory.
Kaggle credentials: set KAGGLE_USERNAME + KAGGLE_KEY env vars,
                    or place ~/.kaggle/kaggle.json
"""

import os
import argparse
import random
import json
from pathlib import Path

# ── GPU / CPU setup ────────────────────────────────────────────────────────────
# Only force CPU when --cpu flag is explicitly passed; default lets TF auto-detect.
# This allows the same script to work on both Colab (GPU) and laptops (CPU).
_CPU_FORCED = False  # toggled by --cpu flag at parse time (see bottom)

import numpy as np
import cv2
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers, regularizers
from tensorflow.keras.callbacks import (
    ModelCheckpoint, EarlyStopping, ReduceLROnPlateau, CSVLogger
)
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix
from tqdm import tqdm

IMG_SIZE   = (96, 96)   # 96×96 is fast on CPU and sufficient for face artefacts
SEED       = 42
FAKE_LABEL = 0
REAL_LABEL = 1

# ── Kaggle download ────────────────────────────────────────────────────────────

def download_kaggle_dataset(slug: str, dest: Path) -> None:
    if dest.exists() and any(dest.iterdir()):
        print(f"[skip] {slug} already at {dest}")
        return
    dest.mkdir(parents=True, exist_ok=True)
    ret = os.system(f"kaggle datasets download -d {slug} -p {dest} --unzip")
    if ret != 0:
        raise RuntimeError(
            f"Kaggle download failed for {slug}.\n"
            "Make sure KAGGLE_USERNAME and KAGGLE_KEY are set,\n"
            "or that ~/.kaggle/kaggle.json exists."
        )
    print(f"[ok] Downloaded {slug} → {dest}")


def download_datasets(data_root: Path) -> None:
    download_kaggle_dataset("hungle3401/faceforensics",      data_root / "faceforensics")
    download_kaggle_dataset("dragonshadow/deepfakedataset",  data_root / "dragon")


# ── Face detection ─────────────────────────────────────────────────────────────

face_cascade = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
)


def extract_face(img_bgr: np.ndarray, margin: float = 0.2) -> np.ndarray | None:
    """Detect and crop the largest face. Returns the full image if no face found."""
    gray  = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(48, 48))
    if len(faces) == 0:
        return cv2.resize(img_bgr, IMG_SIZE)   # fallback: full frame
    x, y, w, h = sorted(faces, key=lambda f: f[2] * f[3], reverse=True)[0]
    m  = int(min(w, h) * margin)
    x1 = max(0, x - m);  y1 = max(0, y - m)
    x2 = min(img_bgr.shape[1], x + w + m)
    y2 = min(img_bgr.shape[0], y + h + m)
    return cv2.resize(img_bgr[y1:y2, x1:x2], IMG_SIZE)


def frames_from_video(video_path: Path, max_frames: int = 5) -> list[np.ndarray]:
    cap   = cv2.VideoCapture(str(video_path))
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    if total == 0:
        cap.release()
        return []
    indices = np.linspace(0, total - 1, min(max_frames, total), dtype=int)
    frames  = []
    for idx in indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
        ret, frame = cap.read()
        if ret:
            frames.append(frame)
    cap.release()
    return frames


# ── Dataset builder ────────────────────────────────────────────────────────────

VIDEO_EXTS = {".mp4", ".avi", ".mov", ".mkv"}
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp"}


def collect_samples(data_root: Path, max_per_class: int = 1000):
    images, labels = [], []

    def add(img_bgr, label):
        face = extract_face(img_bgr)
        # Convert BGR → RGB before storing (models expect RGB)
        images.append(cv2.cvtColor(face, cv2.COLOR_BGR2RGB))
        labels.append(label)

    def process(p: Path, label: int):
        s = p.suffix.lower()
        if s in IMAGE_EXTS:
            img = cv2.imread(str(p))
            if img is not None:
                add(img, label)
        elif s in VIDEO_EXTS:
            for frame in frames_from_video(p):
                add(frame, label)

    datasets = [
        (data_root / "faceforensics", [
            ("real", REAL_LABEL), ("original", REAL_LABEL),
            ("fake", FAKE_LABEL), ("manipulated", FAKE_LABEL),
        ]),
        (data_root / "dragon", [
            ("real",      REAL_LABEL), ("Real",      REAL_LABEL),
            ("original",  REAL_LABEL),
            ("fake",      FAKE_LABEL), ("Fake",      FAKE_LABEL),
            ("deepfake",  FAKE_LABEL),
        ]),
    ]

    for root, folders in datasets:
        for folder, label in folders:
            folder_path = root / folder
            if not folder_path.exists():
                continue
            files = [f for f in folder_path.rglob("*") if f.is_file()]
            random.shuffle(files)
            count = 0
            for f in tqdm(files, desc=f"{root.name}/{folder}"):
                if count >= max_per_class // 2:
                    break
                process(f, label)
                count += 1

    print(f"\n[dataset] {len(images)} samples  "
          f"(real={labels.count(REAL_LABEL)}, fake={labels.count(FAKE_LABEL)})")
    return images, labels


# ── Model architectures ────────────────────────────────────────────────────────

def build_custom_cnn(input_shape=(*IMG_SIZE, 3)) -> keras.Model:
    """
    5-block CNN with depthwise separable convs in blocks 3-5.
    Grad-CAM target layer: conv5_gradcam
    """
    reg = regularizers.l2(1e-4)
    inp = keras.Input(shape=input_shape, name="input_image")

    x = layers.Conv2D(32, 3, padding="same", kernel_regularizer=reg, name="conv1")(inp)
    x = layers.BatchNormalization()(x); x = layers.Activation("relu")(x)
    x = layers.MaxPooling2D(2)(x);      x = layers.Dropout(0.1)(x)

    x = layers.Conv2D(64, 3, padding="same", kernel_regularizer=reg, name="conv2")(x)
    x = layers.BatchNormalization()(x); x = layers.Activation("relu")(x)
    x = layers.MaxPooling2D(2)(x);      x = layers.Dropout(0.2)(x)

    x = layers.SeparableConv2D(128, 3, padding="same", name="conv3")(x)
    x = layers.BatchNormalization()(x); x = layers.Activation("relu")(x)
    x = layers.MaxPooling2D(2)(x);      x = layers.Dropout(0.3)(x)

    x = layers.SeparableConv2D(128, 3, padding="same", name="conv4")(x)
    x = layers.BatchNormalization()(x); x = layers.Activation("relu")(x)
    x = layers.MaxPooling2D(2)(x);      x = layers.Dropout(0.3)(x)

    x = layers.SeparableConv2D(256, 3, padding="same", name="conv5_gradcam")(x)
    x = layers.BatchNormalization()(x); x = layers.Activation("relu")(x)
    x = layers.GlobalAveragePooling2D(); x = layers.Dropout(0.4)(x)

    x = layers.Dense(128, activation="relu", kernel_regularizer=reg)(x)
    x = layers.Dropout(0.4)(x)
    out = layers.Dense(1, activation="sigmoid", name="prediction")(x)
    return keras.Model(inp, out, name="DeepVisionCNN")


def build_transfer_model(input_shape=(*IMG_SIZE, 3)) -> keras.Model:
    """
    MobileNetV2 transfer learning.
    Input must be RGB (handled in collect_samples via BGR→RGB conversion).
    Grad-CAM target layer: Conv_1
    """
    base = keras.applications.MobileNetV2(
        input_shape=input_shape, include_top=False, weights="imagenet"
    )
    for layer in base.layers[:-30]:
        layer.trainable = False

    inp = keras.Input(shape=input_shape, name="input_image")
    # preprocess_input expects float values in [0,255] or already in [0,1]
    # We pass [0,1] normalised, so multiply back to [0,255] range for MobileNetV2
    x   = layers.Rescaling(255.0)(inp)
    x   = keras.applications.mobilenet_v2.preprocess_input(x)
    x   = base(x, training=False)
    x   = layers.GlobalAveragePooling2D()(x)
    x   = layers.Dense(128, activation="relu")(x)
    x   = layers.Dropout(0.4)(x)
    out = layers.Dense(1, activation="sigmoid", name="prediction")(x)

    model = keras.Model(inp, out, name="DeepVisionMobileNet")
    model._gradcam_layer = "Conv_1"
    return model


# ── Training ───────────────────────────────────────────────────────────────────

def train(args) -> None:
    random.seed(SEED); np.random.seed(SEED); tf.random.set_seed(SEED)

    # Apply CPU-only mode only when explicitly requested
    if args.cpu:
        os.environ["CUDA_VISIBLE_DEVICES"] = "-1"
        tf.config.threading.set_intra_op_parallelism_threads(0)
        tf.config.threading.set_inter_op_parallelism_threads(0)
        print("[info] CPU-only mode forced via --cpu flag")
    else:
        gpus = tf.config.list_physical_devices("GPU")
        if gpus:
            print(f"[info] GPU detected: {gpus}")
        else:
            print("[info] No GPU found — running on CPU")

    os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

    data_root   = Path(args.data_dir)
    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    print(f"\n{'='*52}")
    print(f"  Mode:          {'Transfer (MobileNetV2)' if args.transfer else 'Custom CNN'}")
    print(f"  Image size:    {IMG_SIZE}")
    print(f"  Max/class:     {args.max_per_class}")
    print(f"  Epochs:        {args.epochs}")
    print(f"  Batch size:    {args.batch_size}")
    print(f"{'='*52}\n")

    if args.download:
        download_datasets(data_root)

    images, labels = collect_samples(data_root, args.max_per_class)
    if not images:
        raise RuntimeError(
            "No samples found. Run with --download, or check dataset folder structure:\n"
            "  data/faceforensics/real/  data/faceforensics/fake/\n"
            "  data/dragon/real/         data/dragon/fake/"
        )

    # Normalise to [0, 1]
    X = np.array(images, dtype="float32") / 255.0
    y = np.array(labels, dtype="float32")

    X_train, X_tmp, y_train, y_tmp = train_test_split(X, y, test_size=0.2, random_state=SEED, stratify=y)
    X_val,   X_test, y_val, y_test = train_test_split(X_tmp, y_tmp, test_size=0.5, random_state=SEED, stratify=y_tmp)
    print(f"[split] Train={len(X_train)}  Val={len(X_val)}  Test={len(X_test)}")

    augment = keras.Sequential([
        layers.RandomFlip("horizontal"),
        layers.RandomRotation(0.05),
        layers.RandomZoom(0.05),
        layers.RandomBrightness(0.08),
        layers.RandomContrast(0.08),
    ], name="augmentation")

    if args.transfer:
        model = build_transfer_model()
        gradcam_layer = getattr(model, "_gradcam_layer", "Conv_1")
        lr1, lr2 = 5e-4, 1e-4
    else:
        model = build_custom_cnn()
        gradcam_layer = "conv5_gradcam"
        lr1, lr2 = 1e-3, None

    model.summary(line_length=80)

    n_fake = int(np.sum(y_train == FAKE_LABEL))
    n_real = int(np.sum(y_train == REAL_LABEL))
    total  = n_fake + n_real
    cw     = {FAKE_LABEL: total / (2 * n_fake), REAL_LABEL: total / (2 * n_real)}
    print(f"[weights] {cw}")

    cpu_count = os.cpu_count() or 4

    def make_ds(X, y, augment_on=False):
        ds = tf.data.Dataset.from_tensor_slices((X, y))
        if augment_on:
            ds = ds.shuffle(min(2048, len(X)), seed=SEED)
        ds = ds.batch(args.batch_size)
        if augment_on:
            ds = ds.map(lambda xb, yb: (augment(xb, training=True), yb),
                        num_parallel_calls=cpu_count)
        return ds.prefetch(tf.data.AUTOTUNE)

    train_ds = make_ds(X_train, y_train, augment_on=True)
    val_ds   = make_ds(X_val,   y_val)
    test_ds  = make_ds(X_test,  y_test)

    def callbacks(suffix=""):
        ckpt = output_path.with_stem(output_path.stem + suffix) if suffix else output_path
        return [
            ModelCheckpoint(str(ckpt), save_best_only=True, monitor="val_auc", mode="max", verbose=1),
            EarlyStopping(monitor="val_auc", patience=5, mode="max", restore_best_weights=True, verbose=1),
            ReduceLROnPlateau(monitor="val_loss", factor=0.5, patience=2, min_lr=1e-6, verbose=1),
            CSVLogger(str(output_path.parent / f"log{suffix}.csv")),
        ]

    def compile_model(lr):
        model.compile(
            optimizer=keras.optimizers.Adam(lr),
            loss="binary_crossentropy",
            metrics=["accuracy", keras.metrics.AUC(name="auc"),
                     keras.metrics.Precision(name="precision"),
                     keras.metrics.Recall(name="recall")],
        )

    # Phase 1
    print("\n[phase 1] Training head…")
    compile_model(lr1)
    model.fit(train_ds, epochs=args.epochs, validation_data=val_ds,
              callbacks=callbacks(), class_weight=cw, verbose=1)

    # Phase 2 — fine-tune backbone (transfer only)
    if args.transfer and lr2:
        print(f"\n[phase 2] Fine-tuning backbone (lr={lr2})…")
        for layer in model.layers:
            layer.trainable = True
        compile_model(lr2)
        model.fit(train_ds, epochs=max(5, args.epochs // 3), validation_data=val_ds,
                  callbacks=callbacks("_ft"), class_weight=cw, verbose=1)

    # Evaluate
    print("\n── Test evaluation ──")
    results = model.evaluate(test_ds, verbose=1)
    metrics = dict(zip(model.metrics_names, results))
    y_pred  = (model.predict(test_ds, verbose=0) > 0.5).astype(int).flatten()
    print(classification_report(y_test, y_pred, target_names=["Fake", "Real"]))
    print("Confusion matrix:\n", confusion_matrix(y_test, y_pred))

    # Save
    model.save(str(output_path))
    with open(output_path.with_suffix(".json"), "w") as f:
        json.dump({
            "img_size":      list(IMG_SIZE),
            "gradcam_layer": gradcam_layer,
            "transfer":      args.transfer,
            "color_mode":    "rgb",
            "test_metrics":  {k: float(v) for k, v in metrics.items()},
        }, f, indent=2)

    print(f"\n[ok] Model  → {output_path}")
    print(f"[ok] Meta   → {output_path.with_suffix('.json')}")


# ── Entry point ────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Train DeepVision deepfake detector",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    parser.add_argument("--data_dir",      default="data")
    parser.add_argument("--output",        default="weights/deepvision_cnn.keras")
    parser.add_argument("--epochs",        type=int,  default=20)
    parser.add_argument("--batch_size",    type=int,  default=16)
    parser.add_argument("--max_per_class", type=int,  default=1000)
    parser.add_argument("--download",      action="store_true", help="Download Kaggle datasets")
    parser.add_argument("--transfer",      action="store_true", help="Use MobileNetV2 transfer learning")
    parser.add_argument("--cpu",           action="store_true", help="Force CPU-only mode (disables GPU)")
    args = parser.parse_args()
    train(args)
