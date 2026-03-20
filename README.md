# DeepVision — AI Deepfake Detection System

> CNN + Grad-CAM deepfake detector with MERN stack frontend and Python FastAPI ML service.
> SIH Problem No. 25159 · MLR Institute of Technology

---

## Architecture

```
deepvision/
├── ml-service/          # Python FastAPI — CNN inference + Grad-CAM
│   ├── app/
│   │   ├── main.py
│   │   ├── routers/     # predict.py, health.py
│   │   ├── models/      # model_manager.py (singleton loader)
│   │   └── utils/       # gradcam.py, preprocess.py
│   ├── training/
│   │   └── train.py     # Full training pipeline
│   └── weights/         # Saved model (generated after training)
├── backend/             # Node.js / Express — REST API + MongoDB
│   └── src/
│       ├── server.js
│       ├── config/      # db.js, cloudinary.js, logger.js
│       ├── controllers/ # authController.js, scanController.js
│       ├── middleware/  # auth.js, upload.js, errorHandler.js
│       ├── models/      # User.js, Scan.js
│       └── routes/      # auth.js, scans.js, users.js
├── frontend/            # React + Vite + Tailwind
│   └── src/
│       ├── pages/       # Landing, Login, Register, Dashboard, Scan, History, Detail
│       ├── components/  # Layout, ProtectedRoute
│       ├── store/       # authStore.js (Zustand)
│       └── utils/       # api.js (Axios)
└── docker-compose.yml
```

---

## Quick Start

### 1. Clone and configure

```bash
git clone <repo-url>
cd deepvision
cp .env.example .env
# Edit .env with your MongoDB password, JWT secret, and Cloudinary credentials
```

### 2. Train the model (one-time) — No GPU required

Three options — pick what suits you:

#### Option A — Google Colab (recommended, free T4 GPU, ~30 min)
1. Open `ml-service/training/colab_train.ipynb` in [Google Colab](https://colab.research.google.com)
2. Set runtime to **T4 GPU**: Runtime → Change runtime type → T4 GPU
3. Follow the cells — downloads datasets, trains, lets you download the weights
4. Copy `deepvision_cnn.keras` + `deepvision_cnn.json` into `ml-service/weights/`

#### Option B — CPU on your own machine (~45–90 min)
```bash
cd ml-service
pip install -r requirements.txt

# Kaggle credentials
export KAGGLE_USERNAME=your_username
export KAGGLE_KEY=your_api_key
# OR create: ~/.kaggle/kaggle.json  →  {"username":"...","key":"..."}

# Recommended: MobileNetV2 transfer learning (fastest + most accurate on CPU)
python training/train.py \
  --download --transfer --cpu \
  --epochs 20 --batch_size 16 --max_per_class 1000

# Custom CNN (no pretrained weights)
python training/train.py --download --epochs 25 --batch_size 16 --max_per_class 1000
```

| Flag | Effect |
|------|--------|
| `--transfer` | MobileNetV2 + ImageNet weights — **best CPU option** |
| `--max_per_class 1000` | 1000 real + 1000 fake — fast, good accuracy (~45 min) |
| `--max_per_class 3000` | Better accuracy, ~3x longer |
| `--batch_size 16` | Optimal for CPU RAM |

### 3. Start all services with Docker

```bash
# From the project root
docker-compose up --build

# Services start on:
#   Frontend:   http://localhost:3000
#   Backend:    http://localhost:5000
#   ML service: http://localhost:8000
#   MongoDB:    localhost:27017
```

### 4. Run without Docker (development)

**ML service:**
```bash
cd ml-service
MODEL_PATH=weights/deepvision_cnn.keras uvicorn app.main:app --reload --port 8000
```

**Backend:**
```bash
cd backend
npm install
# Create backend/.env (see below)
npm run dev
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
# Vite dev server at http://localhost:3000
# Proxies /api → localhost:5000
```

---

## Environment Variables

### Root `.env` (used by docker-compose)
```env
MONGO_ROOT_USER=admin
MONGO_ROOT_PASS=secret
JWT_SECRET=your_long_random_secret
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

### `backend/.env` (for local dev without Docker)
```env
MONGO_URI=mongodb://localhost:27017/deepvision
JWT_SECRET=your_long_random_secret
ML_SERVICE_URL=http://localhost:8000
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
PORT=5000
NODE_ENV=development
```

---

## API Reference

### Auth
| Method | Endpoint | Body | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | `{name, email, password}` | Create account |
| POST | `/api/auth/login` | `{email, password}` | Sign in, returns JWT |
| GET  | `/api/auth/me` | — | Get current user (auth required) |

### Scans
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/scans/analyse` | Upload file (multipart), runs ML analysis |
| GET  | `/api/scans` | List scans (paginated, filterable by label/mediaType) |
| GET  | `/api/scans/stats` | Aggregate stats for current user |
| GET  | `/api/scans/:id` | Get single scan |
| DELETE | `/api/scans/:id` | Delete scan |

### ML Service
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/predict` | Raw inference (image or video file) |
| POST | `/api/predict/batch` | Batch inference (up to 10 images) |
| GET  | `/health` | Service health + model status |

---

## Datasets

| Dataset | Kaggle Slug | Contents |
|---------|-------------|----------|
| FaceForensics++ | `hungle3401/faceforensics` | Real + manipulated face videos (multiple methods) |
| DRAGON Deepfake | `dragonshadow/deepfakedataset` | Real + deepfake short video clips |

Both datasets are downloaded automatically when you run `train.py --download`.

---

## Model Details

- **Architecture**: Custom 5-block CNN (32→64→128→256→512 filters)
- **Input**: 128×128 RGB face crops
- **Training**: Binary cross-entropy, Adam, early stopping on val AUC
- **Explainability**: Grad-CAM on `conv5_gradcam` layer
- **Augmentation**: Random flip, rotation ±5°, zoom ±5%, brightness/contrast ±10%

---

## Cloudinary Setup

1. Sign up at [cloudinary.com](https://cloudinary.com) (free tier: 25GB storage, 25GB bandwidth/month)
2. Copy your cloud name, API key, and API secret from the dashboard
3. Add them to `.env`

> If you skip Cloudinary credentials, scans still work — media just won't be stored remotely. The Grad-CAM heatmap is always returned as base64 in the API response and displayed immediately in the UI.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, Tailwind CSS, Framer Motion, Zustand, Recharts |
| Backend | Node.js, Express, MongoDB, Mongoose, JWT, Multer, Cloudinary |
| ML Service | Python, FastAPI, TensorFlow/Keras, OpenCV, Grad-CAM |
| Infrastructure | Docker Compose, Nginx (SPA serving + proxy) |
