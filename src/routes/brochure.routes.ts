import express from "express";
import multer from "multer";
import {
  getBrochure,
  openBrochure,
  uploadBrochure,
  deleteBrochure,
} from "../controllers/brochure.controller.js";
import { protect, authorize } from "../middleware/auth.middleware.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === "application/pdf" ||
      file.originalname.toLowerCase().endsWith(".pdf");

    if (isPdf) {
      cb(null, true);
      return;
    }

    cb(new Error("Only PDF files are allowed."));
  },
});

const uploadBrochureFile = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) => {
  upload.single("file")(req as any, res as any, (err: unknown) => {
    if (err) {
      const message =
        err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE"
          ? "File too large. Maximum size is 20MB."
          : err instanceof Error
            ? err.message
            : "File upload error";

      res.status(400).json({
        success: false,
        message,
      });
      return;
    }
    next();
  });
};

router.get("/", getBrochure);
router.get("/file", openBrochure);
router.put("/", protect, authorize("admin"), uploadBrochureFile, uploadBrochure);
router.delete("/", protect, authorize("admin"), deleteBrochure);

export default router;
