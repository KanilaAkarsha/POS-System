import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    pinHash: { type: String, select: false },
    role: { type: String, enum: ["admin", "cashier"], default: "cashier" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.pre("save", async function () {
  if (this.isModified("password")) this.password = await bcrypt.hash(this.password, 10);
  if (this.isModified("pinHash") && this.pinHash) this.pinHash = await bcrypt.hash(this.pinHash, 10);
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.comparePin = function (candidate) {
  return Boolean(this.pinHash) && bcrypt.compare(candidate, this.pinHash);
};

export default mongoose.model("User", userSchema);
