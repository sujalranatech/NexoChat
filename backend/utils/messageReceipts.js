import Message from "../models/message.model.js";
export async function markDelivered(userId, io) {
  // Work in bounded batches so reconnecting after a long absence stays inexpensive.
  while (true) {
    const pending = await Message.find({ reciverId: userId, deliveredAt: null })
      .select("_id senderId")
      .limit(200)
      .lean();
    if (!pending.length) return;
    const at = new Date();
    await Message.updateMany(
      { _id: { $in: pending.map((item) => item._id) }, deliveredAt: null },
      { $set: { deliveredAt: at } },
    );
    const groups = new Map();
    pending.forEach((item) => {
      const id = String(item.senderId);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(String(item._id));
    });
    for (const [senderId, messageIds] of groups)
      io.to(senderId).emit("messageReceipt", { messageIds, deliveredAt: at });
  }
}
