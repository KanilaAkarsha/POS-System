import express from "express";
import {
  getCustomers,
  lookupByPhone,
  getCustomer,
  getCustomerSales,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from "../controllers/customerController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/", protect, getCustomers);
router.get("/lookup", protect, lookupByPhone);
router.get("/:id", protect, getCustomer);
router.get("/:id/sales", protect, getCustomerSales);
router.post("/", protect, createCustomer);
router.put("/:id", protect, updateCustomer);
router.delete("/:id", protect, authorize("admin"), deleteCustomer);

export default router;
