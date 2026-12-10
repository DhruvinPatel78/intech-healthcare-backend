import mongoose, { Document, Schema } from "mongoose";

export interface IBrochure extends Document {
  url: string;
  publicId: string;
  filename: string;
  createdAt: Date;
  updatedAt: Date;
}

const brochureSchema = new Schema<IBrochure>(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    publicId: {
      type: String,
      required: true,
      trim: true,
    },
    filename: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

export const Brochure = mongoose.model<IBrochure>("Brochure", brochureSchema);
