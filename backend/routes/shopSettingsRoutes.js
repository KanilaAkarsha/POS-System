import express from "express";
import { deleteReceiptLogo, getReceiptLogo, getReceiptPreviewPDF, getShopSettings, updateReceiptLogo, updateShopSettings } from "../controllers/shopSettingsController.js";
import { protect, authorize } from "../middleware/auth.js";
import { uploadReceiptLogoFile } from "../middleware/receiptLogoUpload.js";

const router = express.Router();

router.get("/", protect, getShopSettings);
router.get("/logo", protect, getReceiptLogo);
router.post("/logo", protect, authorize("admin"), uploadReceiptLogoFile, updateReceiptLogo);
router.delete("/logo", protect, authorize("admin"), deleteReceiptLogo);
router.post("/receipt-preview", protect, authorize("admin"), getReceiptPreviewPDF);
router.put("/", protect, authorize("admin"), updateShopSettings);

export default router;
