import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**
 * Upload a Buffer or base64 string to Cloudinary.
 * @param {Buffer|string} data   - file buffer or base64 data URI
 * @param {string}        folder - Cloudinary folder name
 * @param {string}        [resourceType] - "image" | "video" | "raw"
 */
export async function uploadToCloudinary(data, folder = "deepvision", resourceType = "auto") {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: resourceType },
      (err, result) => (err ? reject(err) : resolve(result))
    );

    if (Buffer.isBuffer(data)) {
      stream.end(data);
    } else {
      // base64 string
      const base64Data = data.replace(/^data:\w+\/\w+;base64,/, "");
      stream.end(Buffer.from(base64Data, "base64"));
    }
  });
}

/**
 * Upload a base64 PNG heatmap string to Cloudinary.
 */
export async function uploadHeatmap(base64Png) {
  if (!base64Png) return { secure_url: null };
  return cloudinary.uploader.upload(`data:image/png;base64,${base64Png}`, {
    folder: "deepvision/heatmaps",
    resource_type: "image",
  });
}

export default cloudinary;
