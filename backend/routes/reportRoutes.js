import express from "express";
import {
  getSummary,
  getSalesByDay,
  getSalesByMonth,
  getTopProducts,
  getSalesByCategory,
  getLowStock,
  getCurrentShiftReport,
} from "../controllers/reportController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/summary", protect, authorize("admin"), getSummary);
router.get("/current-shift", protect, getCurrentShiftReport);
router.get("/sales-by-day", protect, authorize("admin"), getSalesByDay);
router.get("/sales-by-month", protect, authorize("admin"), getSalesByMonth);
router.get("/top-products", protect, authorize("admin"), getTopProducts);
router.get("/sales-by-category", protect, authorize("admin"), getSalesByCategory);
router.get("/low-stock", protect, authorize("admin"), getLowStock);

export default router;
