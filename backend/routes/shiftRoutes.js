import express from "express";
import { protect } from "../middleware/auth.js";
import { closeShift, getCurrentShift, openShift } from "../controllers/shiftController.js";

const router = express.Router();
router.get("/current", protect, getCurrentShift);
router.post("/open", protect, openShift);
router.post("/close", protect, closeShift);

export default router;
