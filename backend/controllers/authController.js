import jwt from "jsonwebtoken";
import User from "../models/User.js";

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

// @route POST /api/auth/register (public) — self-signup, always cashier except the very first user
export const register = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
      return res.status(400).json({ message: "Enter a name, valid email, and password of at least 8 characters." });
    }
    if (await User.exists({})) {
      return res.status(403).json({ message: "Public registration is closed. Ask an administrator to create your account." });
    }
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
    const { email, password, employeeId, pin } = req.body;
    const loginId = String(email || employeeId || "").trim().toLowerCase();
    const user = await User.findOne({ email: loginId }).select("+pinHash");
    const valid = user && (pin
      ? /^\d{4,6}$/.test(String(pin)) && await user.comparePin(String(pin))
      : await user.comparePassword(password || ""));
    if (!valid) {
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
    const { name, email, password, role, pin } = req.body;
    if (pin && !/^\d{4,6}$/.test(String(pin))) {
      return res.status(400).json({ message: "PIN must contain 4 to 6 digits." });
    }
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: "Email already in use" });
    const user = await User.create({
      name,
      email,
      password,
      ...(pin && /^\d{4,6}$/.test(String(pin)) ? { pinHash: String(pin) } : {}),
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
  const { role, active, password } = req.body;
  if (password !== undefined && String(password).length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters." });
  }

  if (req.params.id === String(req.user._id)) {
    if (role && role !== "admin") {
      return res.status(400).json({ message: "You cannot change your own role" });
    }
    if (active === false) {
      return res.status(400).json({ message: "You cannot deactivate your own account" });
    }
  }

  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  if (role) user.role = role;
  if (active !== undefined) user.active = active;
  if (password !== undefined) user.password = password;
  await user.save();
  const response = user.toObject();
  delete response.password;
  delete response.pinHash;
  res.json(response);
};
