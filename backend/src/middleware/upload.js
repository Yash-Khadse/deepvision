import multer from "multer";

const ALLOWED_MIME = [
  "image/jpeg", "image/png", "image/webp", "image/bmp",
  "video/mp4", "video/avi", "video/quicktime", "video/x-matroska", "video/webm",
];

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported file type: ${file.mimetype}`), false);
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
});
