import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reciverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    clientMessageId: { type: String, maxlength: 100 },
    requestHash: { type: String, select: false },
    message: { type: String, default: "" },
    image: { type: String, default: "" },
    imagePublicId: { type: String, select: false },
    deliveredAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);
schema.index(
  { senderId: 1, clientMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientMessageId: { $type: "string" } },
  },
);
schema.index({ senderId: 1, reciverId: 1, createdAt: -1, _id: -1 });
schema.index({ reciverId: 1, readAt: 1, createdAt: -1 });
export default mongoose.model("Message", schema);
