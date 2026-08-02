import express from "express";
import { register, login, getMe, listUsers, createUser, updateUser } from "../controllers/authController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", protect, getMe);
router.get("/users", protect, authorize("admin"), listUsers);
router.post("/users", protect, authorize("admin"), createUser);
router.patch("/users/:id", protect, authorize("admin"), updateUser);

export default router;
