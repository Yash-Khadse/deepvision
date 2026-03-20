import FormData from "form-data";
import fetch from "node-fetch";
import Scan from "../models/Scan.js";
import User from "../models/User.js";
import { uploadToCloudinary, uploadHeatmap } from "../config/cloudinary.js";
import logger from "../config/logger.js";

const ML_URL = process.env.ML_SERVICE_URL || "http://localhost:8000";

// ─── POST /api/scans/analyse ──────────────────────────────────────────────────
export const analyseMedia = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    const { buffer, originalname, mimetype, size } = req.file;

    // 1. Forward to ML service
    const form = new FormData();
    form.append("file", buffer, { filename: originalname, contentType: mimetype });

    const mlRes = await fetch(`${ML_URL}/api/predict`, {
      method: "POST",
      body: form,
      headers: form.getHeaders(),
    });

    if (!mlRes.ok) {
      const err = await mlRes.json().catch(() => ({}));
      return res.status(mlRes.status).json({ message: err.detail || "ML service error" });
    }

    const mlData = await mlRes.json();

    // 2. Upload original media + heatmap to Cloudinary (non-blocking on error)
    let cloudinaryUrl = null, heatmapUrl = null, faceUrl = null;
    try {
      const isVideo = mimetype.startsWith("video/");
      const [mediaResult, heatResult, faceResult] = await Promise.all([
        uploadToCloudinary(buffer, "deepvision/media", isVideo ? "video" : "image"),
        uploadHeatmap(mlData.heatmap_b64),
        uploadHeatmap(mlData.face_b64),
      ]);
      cloudinaryUrl = mediaResult.secure_url;
      heatmapUrl    = heatResult.secure_url;
      faceUrl       = faceResult.secure_url;
    } catch (uploadErr) {
      logger.warn("Cloudinary upload failed (scan still saved):", uploadErr.message);
    }

    // 3. Persist scan to MongoDB
    const scan = await Scan.create({
      user: req.user._id,
      mediaType: mlData.media_type,
      originalFilename: originalname,
      fileSize: size,
      cloudinaryUrl,
      heatmapUrl,
      faceUrl,
      label: mlData.label,
      confidence: mlData.confidence,
      realProbability: mlData.real_probability,
      fakeProbability: mlData.fake_probability,
      inferenceMs: mlData.inference_ms,
      frameCount: mlData.frame_count,
      frameResults: mlData.frame_results,
    });

    // 4. Increment user scan counter
    await User.findByIdAndUpdate(req.user._id, { $inc: { scanCount: 1 } });

    res.status(201).json({
      scan,
      heatmap_b64: mlData.heatmap_b64,
      face_b64: mlData.face_b64,
      frame_results: mlData.frame_results,
    });
  } catch (err) { next(err); }
};

// ─── GET /api/scans ───────────────────────────────────────────────────────────
export const getScans = async (req, res, next) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const skip  = (page - 1) * limit;

    const filter = { user: req.user._id };
    if (req.query.label) filter.label = req.query.label;
    if (req.query.mediaType) filter.mediaType = req.query.mediaType;
    if (req.query.search) filter.$text = { $search: req.query.search };

    const [scans, total] = await Promise.all([
      Scan.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Scan.countDocuments(filter),
    ]);

    res.json({ scans, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
};

// ─── GET /api/scans/:id ───────────────────────────────────────────────────────
export const getScan = async (req, res, next) => {
  try {
    const scan = await Scan.findOne({ _id: req.params.id, user: req.user._id });
    if (!scan) return res.status(404).json({ message: "Scan not found" });
    res.json({ scan });
  } catch (err) { next(err); }
};

// ─── DELETE /api/scans/:id ────────────────────────────────────────────────────
export const deleteScan = async (req, res, next) => {
  try {
    const scan = await Scan.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!scan) return res.status(404).json({ message: "Scan not found" });
    res.json({ message: "Scan deleted" });
  } catch (err) { next(err); }
};

// ─── GET /api/scans/stats ─────────────────────────────────────────────────────
export const getStats = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const [total, fakeCount, realCount, recentScans] = await Promise.all([
      Scan.countDocuments({ user: userId }),
      Scan.countDocuments({ user: userId, label: "fake" }),
      Scan.countDocuments({ user: userId, label: "real" }),
      Scan.find({ user: userId }).sort({ createdAt: -1 }).limit(7).select("label createdAt confidence"),
    ]);

    const avgConfidence = await Scan.aggregate([
      { $match: { user: userId } },
      { $group: { _id: null, avg: { $avg: "$confidence" } } },
    ]);

    res.json({
      total,
      fakeCount,
      realCount,
      fakeRate: total > 0 ? +(fakeCount / total).toFixed(3) : 0,
      avgConfidence: avgConfidence[0]?.avg ? +avgConfidence[0].avg.toFixed(3) : 0,
      recentScans,
    });
  } catch (err) { next(err); }
};
