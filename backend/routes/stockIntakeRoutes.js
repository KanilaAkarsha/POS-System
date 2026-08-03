import express from "express";
import { getStockIntakes, getSupplierSummary } from "../controllers/stockIntakeController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/", protect, authorize("admin"), getStockIntakes);
router.get("/by-supplier-summary", protect, authorize("admin"), getSupplierSummary);

export default router;
