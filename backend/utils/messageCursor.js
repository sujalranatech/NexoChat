import mongoose from "mongoose";
export const encodeCursor = (message) =>
  Buffer.from(
    JSON.stringify({
      t: new Date(message.createdAt).toISOString(),
      i: String(message._id),
    }),
  ).toString("base64url");
export const decodeCursor = (value) => {
  if (typeof value !== "string" || value.length > 256)
    throw new Error("Invalid message cursor.");
  try {
    const data = JSON.parse(Buffer.from(value, "base64url").toString());
    const date = new Date(data.t);
    if (!Number.isFinite(date.getTime()) || !mongoose.isValidObjectId(data.i))
      throw new Error();
    return { createdAt: date, _id: new mongoose.Types.ObjectId(data.i) };
  } catch {
    throw new Error("Invalid message cursor.");
  }
};
export const cursorFilter = (cursor, direction) => ({
  $or: [
    {
      createdAt: { [direction === "after" ? "$gt" : "$lt"]: cursor.createdAt },
    },
    {
      createdAt: cursor.createdAt,
      _id: { [direction === "after" ? "$gt" : "$lt"]: cursor._id },
    },
  ],
});
export const messagePair = (a, b) => ({
  $or: [
    { senderId: a, reciverId: b },
    { senderId: b, reciverId: a },
  ],
});
