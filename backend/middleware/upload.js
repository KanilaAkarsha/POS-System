import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";

const uploadDir = path.join(process.cwd(), "uploads", "products");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = `${req.params.id}-${randomUUID()}${ext}`;
    cb(null, unique);
  },
});

const allowedTypes = [".jpg", ".jpeg", ".png", ".webp", ".gif"];

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!allowedTypes.includes(ext)) {
    const error = new Error("Only image files (JPG, PNG, WebP, or GIF) are allowed.");
    error.code = "INVALID_IMAGE_TYPE";
    return cb(error);
  }
  cb(null, true);
};

export const uploadProductImage = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
});

export const uploadProductImageFile = (req, res, next) => {
  uploadProductImage.single("image")(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ message: "Image must be 10 MB or smaller." });
      }
      if (error.code === "LIMIT_UNEXPECTED_FILE") {
        return res.status(400).json({ message: 'Upload one image using the "image" field.' });
      }
      return res.status(400).json({ message: "Image upload request is invalid." });
    }
    if (error.code === "INVALID_IMAGE_TYPE") {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  });
};
