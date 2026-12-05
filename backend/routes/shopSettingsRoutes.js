import express from "express";
import { getShopSettings, updateShopSettings } from "../controllers/shopSettingsController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/", protect, getShopSettings);
router.put("/", protect, authorize("admin"), updateShopSettings);

export default router;
