import express from "express";
import {
  getProducts,
  getProduct,
  getProductByBarcode,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
  uploadImage,
  deleteImage,
} from "../controllers/productController.js";
import { protect, authorize } from "../middleware/auth.js";
import { uploadProductImage } from "../middleware/upload.js";

const router = express.Router();

router.get("/", protect, getProducts);
router.get("/barcode/:code", protect, getProductByBarcode);
router.get("/:id", protect, getProduct);
router.post("/", protect, authorize("admin"), createProduct);
router.put("/:id", protect, authorize("admin"), updateProduct);
router.delete("/:id", protect, authorize("admin"), deleteProduct);
router.patch("/:id/stock", protect, authorize("admin"), adjustStock);
router.post("/:id/image", protect, authorize("admin"), uploadProductImage.single("image"), uploadImage);
router.delete("/:id/image", protect, authorize("admin"), deleteImage);

export default router;
