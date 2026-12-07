import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    contactId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contact",
      required: true,
    },
    score: {
      type: Number,
      default: 0,
    },
    reasons: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

matchSchema.index({ userId: 1, contactId: 1 }, { unique: true });

export const Match = mongoose.model("Match", matchSchema);
