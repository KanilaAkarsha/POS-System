import express from "express";
import { getReceiptPreviewPDF, getShopSettings, updateShopSettings } from "../controllers/shopSettingsController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/", protect, getShopSettings);
router.post("/receipt-preview", protect, authorize("admin"), getReceiptPreviewPDF);
router.put("/", protect, authorize("admin"), updateShopSettings);

export default router;
