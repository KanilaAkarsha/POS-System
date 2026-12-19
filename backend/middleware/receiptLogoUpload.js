import multer from "multer";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } }).single("logo");

export const uploadReceiptLogoFile = (req, res, next) => {
  upload(req, res, (error) => {
    if (!error) return next();
    if (error.code === "LIMIT_FILE_SIZE") return res.status(413).json({ message: "Logo must be 2 MB or smaller." });
    return res.status(400).json({ message: 'Upload one PNG or JPEG using the "logo" field.' });
  });
};