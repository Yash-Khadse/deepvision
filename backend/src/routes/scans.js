import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
import {
  analyseMedia,
  getScans,
  getScan,
  deleteScan,
  getStats,
} from "../controllers/scanController.js";

const router = Router();

router.use(protect);

router.post("/analyse", upload.single("file"), analyseMedia);
router.get("/stats", getStats);
router.get("/", getScans);
router.get("/:id", getScan);
router.delete("/:id", deleteScan);

export default router;
