const express = require("express");
const multer = require("multer");
const upload = require("../middleware/upload");
const { MAX_MB } = require("../middleware/upload");
const { protect } = require("../middleware/authMiddleware");
const cloudinary = require("../config/cloudinary");

const router = express.Router();

// Upload to Cloudinary
router.post("/", protect, (req, res) => {
  upload.single("image")(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ message: `Image must be under ${MAX_MB}MB` });
      }
      return res.status(400).json({ message: err.message || "Upload failed" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Please choose an image file" });
    }

    try {
      // Convert buffer to base64 for Cloudinary upload
      const base64Image = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      
      // Upload to Cloudinary
      const result = await cloudinary.uploader.upload(base64Image, {
        folder: "palms-grill-menu",
        resource_type: "auto",
        quality: "auto:good",
        fetch_format: "auto",
      });

      const imageUrl = result.secure_url;
      const imagePath = imageUrl; // For compatibility with existing code

      console.log("Image uploaded to Cloudinary:", { 
        publicId: result.public_id, 
        imageUrl 
      });

      res.status(201).json({
        message: "Image uploaded",
        imageUrl,
        imagePath,
        publicId: result.public_id,
      });
    } catch (error) {
      console.error("Cloudinary upload error:", error);
      res.status(500).json({ 
        message: error.message || "Failed to upload image to Cloudinary" 
      });
    }
  });
});

router.delete("/:publicId", protect, async (req, res) => {
  try {
    const publicId = req.params.publicId;
    if (!publicId || publicId.includes("..")) {
      return res.status(400).json({ message: "Invalid public ID" });
    }

    // Delete from Cloudinary
    await cloudinary.uploader.destroy(publicId);

    res.json({ message: "Image deleted from Cloudinary", publicId });
  } catch (err) {
    console.error("Cloudinary delete error:", err);
    res.status(500).json({ message: err.message || "Could not delete image" });
  }
});

router.delete("/", protect, async (req, res) => {
  try {
    const imageRef = req.body?.image || req.body?.imageUrl || req.body?.imagePath;
    
    if (!imageRef) {
      return res.status(400).json({ message: "No image reference provided" });
    }
    
    // Extract public ID from Cloudinary URL if it's a Cloudinary image
    if (imageRef.includes('cloudinary.com')) {
      // Extract public ID from Cloudinary URL
      // URL format: https://res.cloudinary.com/cloud-name/image/upload/v1234567890/folder/public_id.jpg
      const urlParts = imageRef.split('/');
      const filename = urlParts[urlParts.length - 1];
      const publicId = filename.substring(0, filename.lastIndexOf('.'));
      
      await cloudinary.uploader.destroy(`palms-grill-menu/${publicId}`);
      return res.json({ message: "Image deleted from Cloudinary" });
    }

    res.json({ message: "Image reference processed" });
  } catch (err) {
    console.error("Delete error:", err);
    res.status(500).json({ message: err.message || "Could not delete image" });
  }
});

module.exports = router;
