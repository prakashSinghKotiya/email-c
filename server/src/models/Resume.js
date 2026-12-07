import mongoose from "mongoose";

const resumeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    fileName: {
      type: String,
      required: true,
    },
    rawText: {
      type: String,
      required: true,
    },
    parsed: {
      name: { type: String, default: "" },
      education: { type: [String], default: [] },
      companies: { type: [String], default: [] },
      skills: { type: [String], default: [] },
      interests: { type: [String], default: [] },
      city: { type: String, default: "" },
      summary: { type: String, default: "" },
    },
  },
  { timestamps: true }
);

export const Resume = mongoose.model("Resume", resumeSchema);
