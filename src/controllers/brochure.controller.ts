import { Request, Response } from "express";
import { Brochure } from "../models/Brochure.model.js";
import {
  uploadBrochureToCloudinary,
  deleteBrochureFromCloudinary,
  getBrochureDownloadUrl,
} from "../config/cloudinary.js";

const normalizeBrochureName = (value: string) =>
  value.replace(/broucher/gi, (match) => {
    if (match === match.toUpperCase()) return "BROCHURE";
    if (match[0] === match[0]?.toUpperCase()) return "Brochure";
    return "brochure";
  });

const toPublicBrochure = (brochure: {
  url: string;
  publicId?: string;
  filename: string;
  updatedAt: Date;
}) => ({
  url: getBrochureDownloadUrl(brochure.publicId || "", brochure.url),
  fileUrl: brochure.url,
  filename: normalizeBrochureName(brochure.filename),
  updatedAt: brochure.updatedAt,
});

const persistCorrectedFilename = async (brochure: {
  filename: string;
  save: () => Promise<unknown>;
}) => {
  const filename = normalizeBrochureName(brochure.filename);
  if (filename !== brochure.filename) {
    brochure.filename = filename;
    await brochure.save();
  }
};

export const getBrochure = async (_req: Request, res: Response): Promise<void> => {
  try {
    const brochure = await Brochure.findOne({ url: { $exists: true, $ne: "" } }).sort({
      updatedAt: -1,
    });

    if (brochure) {
      await persistCorrectedFilename(brochure);
    }

    res.status(200).json({
      success: true,
      data: brochure ? toPublicBrochure(brochure) : null,
      url: brochure ? toPublicBrochure(brochure).url : null,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Server error",
    });
  }
};

export const openBrochure = async (_req: Request, res: Response): Promise<void> => {
  try {
    const brochure = await Brochure.findOne({ url: { $exists: true, $ne: "" } }).sort({
      updatedAt: -1,
    });

    if (!brochure) {
      res.status(404).json({
        success: false,
        message: "Brochure not found",
      });
      return;
    }

    const downloadUrl = getBrochureDownloadUrl(brochure.publicId || "", brochure.url);
    const fileResponse = await fetch(downloadUrl);

    if (!fileResponse.ok) {
      res.status(502).json({
        success: false,
        message: "Failed to open brochure",
      });
      return;
    }

    const buffer = Buffer.from(await fileResponse.arrayBuffer());
    const filename = normalizeBrochureName(brochure.filename || "brochure.pdf").replace(/"/g, "");

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Length", String(buffer.length));
    res.status(200).send(buffer);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Server error",
    });
  }
};

export const uploadBrochure = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        message: "Please upload a PDF brochure.",
      });
      return;
    }

    const filename = normalizeBrochureName(
      req.file.originalname.replace(/[^a-zA-Z0-9._ -]/g, "_") || "brochure.pdf",
    );

    let uploadResult: { url: string; publicId: string };
    try {
      uploadResult = await uploadBrochureToCloudinary(req.file.buffer, filename);
    } catch (uploadError: any) {
      res.status(400).json({
        success: false,
        message: uploadError.message || "Failed to upload brochure to Cloudinary",
      });
      return;
    }

    const existing = await Brochure.findOne().sort({ updatedAt: -1 });

    if (existing?.publicId) {
      try {
        await deleteBrochureFromCloudinary(existing.publicId);
      } catch (deleteError) {
        console.warn("Failed to delete old brochure from Cloudinary:", deleteError);
      }
    }

    const brochure = existing
      ? await Brochure.findByIdAndUpdate(
          existing._id,
          {
            url: uploadResult.url,
            publicId: uploadResult.publicId,
            filename,
          },
          { new: true },
        )
      : await Brochure.create({
          url: uploadResult.url,
          publicId: uploadResult.publicId,
          filename,
        });

    if (brochure) {
      await Brochure.deleteMany({ _id: { $ne: brochure._id } });
    }

    if (!brochure) {
      res.status(500).json({
        success: false,
        message: "Failed to save brochure",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Brochure saved successfully",
      data: toPublicBrochure(brochure),
      url: toPublicBrochure(brochure).url,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Server error",
    });
  }
};

export const deleteBrochure = async (_req: Request, res: Response): Promise<void> => {
  try {
    const brochure = await Brochure.findOne().sort({ updatedAt: -1 });

    if (!brochure) {
      res.status(404).json({
        success: false,
        message: "Brochure not found",
      });
      return;
    }

    if (brochure.publicId) {
      try {
        await deleteBrochureFromCloudinary(brochure.publicId);
      } catch (error) {
        console.error("Failed to delete brochure from Cloudinary:", error);
      }
    }

    await Brochure.deleteMany({});

    res.status(200).json({
      success: true,
      message: "Brochure deleted successfully",
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Server error",
    });
  }
};
