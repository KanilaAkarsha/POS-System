import jwt from "jsonwebtoken";
import User from "../models/User.js";

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

// @route POST /api/auth/register (public) — self-signup, always cashier except the very first user
export const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: "Email already in use" });

    const userCount = await User.countDocuments();
    // first ever user becomes admin automatically; everyone else self-registers as cashier
    const assignedRole = userCount === 0 ? "admin" : "cashier";

    const user = await User.create({ name, email, password, role: assignedRole });
    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: signToken(user._id),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// @route POST /api/auth/login
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (!user.active) return res.status(403).json({ message: "Account disabled" });

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: signToken(user._id),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// @route GET /api/auth/me
export const getMe = async (req, res) => {
  res.json(req.user);
};

// @route GET /api/auth/users (admin)
export const listUsers = async (req, res) => {
  const users = await User.find().select("-password");
  res.json(users);
};

// @route POST /api/auth/users (admin) — create a user with a chosen role
export const createUser = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: "Email already in use" });
    const user = await User.create({
      name,
      email,
      password,
      role: role === "admin" ? "admin" : "cashier",
    });
    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// @route PATCH /api/auth/users/:id (admin) - toggle active/role
export const updateUser = async (req, res) => {
  const { role, active } = req.body;

  if (req.params.id === String(req.user._id)) {
    if (role && role !== "admin") {
      return res.status(400).json({ message: "You cannot change your own role" });
    }
    if (active === false) {
      return res.status(400).json({ message: "You cannot deactivate your own account" });
    }
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { ...(role && { role }), ...(active !== undefined && { active }) },
    { new: true }
  ).select("-password");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
};
