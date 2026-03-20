import mongoose from "mongoose";

const frameResultSchema = new mongoose.Schema({
  label: String,
  confidence: Number,
  real_probability: Number,
  fake_probability: Number,
}, { _id: false });

const scanSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    mediaType: { type: String, enum: ["image", "video"], required: true },
    originalFilename: { type: String, required: true },
    fileSize: { type: Number },                   // bytes
    cloudinaryUrl: { type: String },              // original media URL
    heatmapUrl: { type: String },                 // Grad-CAM heatmap URL
    faceUrl: { type: String },                    // cropped face URL

    // ML results
    label: { type: String, enum: ["real", "fake"], required: true },
    confidence: { type: Number, required: true },
    realProbability: { type: Number, required: true },
    fakeProbability: { type: Number, required: true },
    inferenceMs: { type: Number },
    frameCount: { type: Number },                 // video only
    frameResults: [frameResultSchema],            // video only

    status: { type: String, enum: ["pending", "complete", "failed"], default: "complete" },
    notes: { type: String, maxlength: 500 },
  },
  { timestamps: true }
);

// Text search on filename
scanSchema.index({ originalFilename: "text" });

export default mongoose.model("Scan", scanSchema);
