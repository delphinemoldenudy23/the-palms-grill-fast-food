const express = require("express");
const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("../config/cloudinary");
const { protect } = require("../middleware/authMiddleware");
const { getUploadFilename } = require("../lib/imageUrl");

const router = express.Router();

// ===============================
// CLOUDINARY STORAGE CONFIG
// ===============================
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "palms-grill",
    allowed_formats: ["jpg", "jpeg", "png", "webp", "gif", "heic", "heif"],
    resource_type: "auto",
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB
  },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp|gif|heic|heif/;
    const ext = allowed.test(file.originalname.split(".").pop().toLowerCase());
    const mime = allowed.test(file.mimetype);

    if (ext && mime) return cb(null, true);
    cb(new Error("Only image files are allowed"));
  },
});

// ===============================
// UPLOAD IMAGE TO CLOUDINARY
// ===============================
router.post("/", protect, (req, res) => {
  upload.single("image")(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({
            message: "Image too large (max 25MB)",
          });
        }
      }

      return res.status(400).json({
        message: err.message || "Upload failed",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "No image selected",
      });
    }

    // Get Cloudinary upload result
    const imageUrl = req.file.secure_url || req.file.url;
    const imagePath = req.file.path;
    const filename = req.file.filename || req.file.public_id;

    return res.status(201).json({
      message: "Image uploaded successfully",
      imageUrl,
      imagePath,
      filename,
    });
  });
});

// ===============================
// DELETE FROM CLOUDINARY BY PUBLIC ID
// ===============================
router.delete("/:publicId", protect, async (req, res) => {
  try {
    const publicId = req.params.publicId;

    if (!publicId || publicId.includes("..")) {
      return res.status(400).json({ message: "Invalid public ID" });
    }

    // Delete from Cloudinary
    await cloudinary.uploader.destroy(`palms-grill/${publicId}`);

    res.json({ message: "Image deleted successfully", publicId });
  } catch (err) {
    res.status(500).json({
      message: err.message || "Delete failed",
    });
  }
});

// ===============================
// DELETE BY IMAGE URL/REF
// ===============================
router.delete("/", protect, async (req, res) => {
  try {
    const imageRef =
      req.body?.image || req.body?.imageUrl || req.body?.imagePath;

    if (!imageRef) {
      return res.status(400).json({
        message: "No image reference provided",
      });
    }

    // Extract public ID from Cloudinary URL
    // URL format: https://res.cloudinary.com/cloud/image/upload/v123/palms-grill/filename.ext
    const publicIdMatch = imageRef.match(/\/palms-grill\/([^/?]+)/);
    const publicId = publicIdMatch ? publicIdMatch[1] : getUploadFilename(imageRef);

    if (!publicId) {
      return res.status(400).json({
        message: "Could not extract public ID from image reference",
      });
    }

    // Delete from Cloudinary
    await cloudinary.uploader.destroy(`palms-grill/${publicId}`);

    res.json({ message: "Image deleted successfully", publicId });
  } catch (err) {
    res.status(500).json({
      message: err.message || "Delete failed",
    });
  }
});

module.exports = router;