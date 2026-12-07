import mongoose from "mongoose";

const emailJobSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    contactId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contact",
      required: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    body: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["DRAFT", "QUEUED", "SENT", "FAILED", "REPLIED"],
      default: "DRAFT",
    },
    error: {
      type: String,
    },
    messageId: {
      type: String,
    },
    queueJobId: {
      type: String,
    },
    sentAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

export const EmailJob = mongoose.model("EmailJob", emailJobSchema);
