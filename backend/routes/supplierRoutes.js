import express from "express";
import {
  getSuppliers,
  getSupplier,
  getSupplierIntakes,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} from "../controllers/supplierController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/", protect, authorize("admin"), getSuppliers);
router.get("/:id", protect, authorize("admin"), getSupplier);
router.get("/:id/intakes", protect, authorize("admin"), getSupplierIntakes);
router.post("/", protect, authorize("admin"), createSupplier);
router.put("/:id", protect, authorize("admin"), updateSupplier);
router.delete("/:id", protect, authorize("admin"), deleteSupplier);

export default router;
