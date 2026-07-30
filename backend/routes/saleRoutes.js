import express from "express";
import {
  createSale,
  getSales,
  getSale,
  getReceiptPDF,
  refundSale,
} from "../controllers/saleController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

router.post("/", protect, createSale);
router.get("/", protect, getSales);
router.get("/:id", protect, getSale);
router.get("/:id/receipt", protect, getReceiptPDF);
router.post("/:id/refund", protect, authorize("admin"), refundSale);

export default router;
